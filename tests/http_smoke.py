"""HTTP regression checks in a temporary installation; run with python3 tests/http_smoke.py.

Requires PHP with the project's extensions. PHP_COMMAND may override the PHP command.
"""
import http.cookiejar
import os
from pathlib import Path
import re
import shlex
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    source = Path(__file__).resolve().parents[1]
    php = shlex.split(os.environ.get('PHP_COMMAND', 'php'))
    with tempfile.TemporaryDirectory(prefix='syh-test-') as directory:
        root = Path(directory)
        for name in ['src', 'templates', 'public']:
            shutil.copytree(source / name, root / name,
                            ignore=shutil.ignore_patterns('wp-content', '*.bak-*'))
        shutil.copy2(source / 'config.php', root / 'config.php')
        (root / 'public/wp-content/uploads').mkdir(parents=True)
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        base = f'http://127.0.0.1:{port}'
        install = php + [str(root / 'public/install.php'), '--site-url=' + base,
                         '--site-name=Regression', '--admin-pass=TestPassword123']
        subprocess.run(install, check=True, capture_output=True)
        db = sqlite3.connect(root / 'data/site.sqlite')
        assert db.execute('SELECT COUNT(*) FROM users').fetchone()[0] == 1
        subprocess.run(install, check=True, capture_output=True)
        assert db.execute('SELECT COUNT(*) FROM users').fetchone()[0] == 1
        db.execute("INSERT INTO options VALUES ('mascot_type', 'none')")
        db.execute("UPDATE options SET value='2' WHERE name='posts_per_page'")
        db.execute("INSERT INTO users (id,login,pass,role) VALUES (2,'writer','','author')")
        db.execute("INSERT INTO terms (id,taxonomy,name,slug,count) VALUES (1,'category','Test','test',5)")
        content = '<h2 id="first">First</h2>' + '<p>Body.</p>' * 60
        content += '<h2 id="second">Second</h2>' + '<p>Body.</p>' * 60
        for i in range(1, 6):
            stamp = f'2026-12-01 00:00:0{i}'
            cursor = db.execute("""INSERT INTO posts
                (slug,title,content,author_id,created_at,updated_at)
                VALUES (?,?,?,2,?,?)""", (f'test-{i}', f'Regression article {i}', content, stamp, stamp))
            db.execute('INSERT INTO post_terms VALUES (?,1)', (cursor.lastrowid,))
        db.commit()
        opener = urllib.request.build_opener(NoRedirect(), urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

        def request(path, data=None, content_type=None):
            body = data if isinstance(data, bytes) else (None if data is None else urllib.parse.urlencode(data).encode())
            req = urllib.request.Request(base + path, data=body,
                                         headers={'User-Agent': 'Mozilla/5.0 regression', 'Accept': 'text/html'})
            if content_type:
                req.add_header('Content-Type', content_type)
            try:
                response = opener.open(req, timeout=10)
            except urllib.error.HTTPError as error:
                response = error
            return response.code, response.headers, response.read().decode()

        def csrf(html):
            return re.search(r'name="_csrf" value="([^"]+)"', html).group(1)

        with (root / 'server.log').open('w') as log:
            env = {**os.environ, 'SYH_DEV_RELOAD': '0'}
            server = subprocess.Popen(php + ['-S', f'127.0.0.1:{port}', '-t', str(root / 'public'),
                                              str(root / 'public/router.php')], stdout=log, stderr=log, env=env)
            try:
                for _ in range(100):
                    try:
                        request('/')
                        break
                    except OSError:
                        time.sleep(.05)
                else:
                    raise AssertionError('Test server did not start')
                code, _, first = request('/?s=Regression')
                assert code == 200 and 'Regression article 5' in first
                code, _, second = request('/page/2/?s=Regression')
                assert code == 200 and 'Regression article 3' in second and 'Regression article 5' not in second
                assert base + '/page/2/?s=Regression' in second
                for route in ['/page/99/', '/page/99/?s=Regression', '/category/test/page/99/',
                              '/author/writer/page/99/', '/2026/12/page/99/', '/administrator/', '/__dev/reload-version']:
                    assert request(route)[0] == 404, route
                for route in ['/category/test/page/2/', '/author/writer/page/2/', '/2026/12/page/2/']:
                    code, _, html = request(route)
                    assert code == 200 and f'href="{base}{route}"' in html, route
                for route in ['/feed/', '/feed/atom/', '/sitemap.xml', '/robots.txt', '/assets/site-redesign.css']:
                    assert request(route)[0] == 200, route
                code, _, html = request('/admin/login/')
                code, _, _ = request('/admin/login/', {'_csrf': csrf(html), 'login': 'admin', 'password': 'TestPassword123'})
                assert code == 302
                for route in ['/', 'posts/', 'pages/', 'comments/', 'media/', 'terms/', 'menu/', 'links/',
                              'settings/', 'appearance/', 'users/', 'profile/', 'games/', 'code/']:
                    result = request('/admin' + route if route == '/' else '/admin/' + route)
                    assert result[0] == 200, (route, result[2], (root / 'data/php-error.log').read_text() if (root / 'data/php-error.log').exists() else '')
                db.execute('DROP TABLE ai_usage')
                db.execute('DROP TABLE ai_cache')
                db.execute('PRAGMA user_version = 5')
                db.commit()
                _, _, html = request('/admin/settings/')
                assert db.execute('PRAGMA user_version').fetchone()[0] == 6
                token = csrf(html)
                request('/admin/settings/', {'_csrf': token, 'site_name': 'Should not save', 'smtp_from': 'invalid'})
                assert db.execute("SELECT value FROM options WHERE name='site_name'").fetchone()[0] == 'Regression'
                request('/admin/settings/', {'_csrf': token, 'site_name': 'Should not save', 'timezone': 'Invalid/Zone'})
                assert db.execute("SELECT value FROM options WHERE name='site_name'").fetchone()[0] == 'Regression'
                request('/admin/settings/', {'_csrf': token, 'timezone': 'UTC', 'site_name': 'Saved'})
                assert db.execute("SELECT value FROM options WHERE name='timezone'").fetchone()[0] == 'UTC'
                assert db.execute("SELECT value FROM options WHERE name='whale_enabled'").fetchone()[0] == '0'
                assert 'whale-moe-core.js' not in request('/')[2]
                boundary = 'syh-regression-boundary'
                upload = (f'--{boundary}\r\nContent-Disposition: form-data; name="_csrf"\r\n\r\n{token}\r\n'
                          f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="example.txt"\r\n'
                          f'Content-Type: text/plain\r\n\r\nTest upload\r\n--{boundary}--\r\n').encode()
                assert request('/admin/media/upload/', upload, 'multipart/form-data; boundary=' + boundary)[0] == 302
                uploaded = db.execute('SELECT file FROM media').fetchone()[0]
                assert request('/wp-content/uploads/' + uploaded)[2] == 'Test upload'
                row = db.execute("SELECT id FROM posts WHERE slug='test-1'").fetchone()[0]
                request('/admin/posts/save/', {'_csrf': token, 'id': row, 'title': 'Edited article', 'slug': 'test-1',
                                              'status': 'publish', 'content': content})
                assert db.execute('SELECT author_id FROM posts WHERE id=?', (row,)).fetchone()[0] == 2
                request('/comment/', {'_csrf': token, 'post_id': row, 'author': 'Admin',
                                      'email': 'admin@example.com', 'comment': 'Regression comment'})
                assert db.execute('SELECT content FROM comments WHERE post_id=?', (row,)).fetchone()[0] == 'Regression comment'
                assert request('/admin/posts/save/', {'id': row, 'title': 'No token'})[0] == 419
                assert db.execute('SELECT title FROM posts WHERE id=?', (row,)).fetchone()[0] == 'Edited article'
                db.execute("UPDATE options SET value=? WHERE name='site_name'", ('</script><script>window.injected=1</script>',))
                db.commit()
                assert '</script><script>window.injected=1</script>' not in request('/')[2]
                print('PASS: installation, pagination, feeds, assets, admin pages, settings, migration, media upload, comments, authorship, CSRF, JSON-LD escaping')
            finally:
                server.terminate()
                server.wait(timeout=10)
                db.close()
            output = (root / 'server.log').read_text()
            assert not re.search(r'Fatal error|Warning:|Uncaught', output), output


if __name__ == '__main__':
    main()
