"""WSGI Server wrapper using Python stdlib wsgiref."""
from wsgiref.simple_server import make_server as _make_server
def run_simple(hostname, port, application, **kwargs):
    with _make_server(hostname, port, application) as httpd:
        httpd.serve_forever()
