"""Lets the private copy of the game reach Steam's image server and nothing else.

DataExporter downloads the achievement pictures, and wine-offline.sh blocks every other connection.
The proxy listens on the port given as its argument and ends with the process that started it.
"""

import os
import select
import socket
import socketserver
import sys
import threading
import time

ALLOWED = "shared.fastly.steamstatic.com:443"


class Handler(socketserver.StreamRequestHandler):
    def handle(self) -> None:
        request = self.rfile.readline().decode("latin1").split()
        while self.rfile.readline().strip():
            pass
        if request[:2] != ["CONNECT", ALLOWED]:
            self.wfile.write(b"HTTP/1.1 403 Forbidden\r\n\r\n")
            return
        host, port = ALLOWED.split(":")
        with socket.create_connection((host, int(port)), timeout=20) as server:
            self.wfile.write(b"HTTP/1.1 200 OK\r\n\r\n")
            other = {self.connection: server, server: self.connection}
            while ready := select.select(list(other), [], [], 60)[0]:
                for source in ready:
                    data = source.recv(65536)
                    if not data:
                        return
                    other[source].sendall(data)


class Proxy(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


with Proxy(("127.0.0.1", int(sys.argv[1])), Handler) as proxy:
    threading.Thread(target=proxy.serve_forever, daemon=True).start()
    parent = os.getppid()
    while os.getppid() == parent:
        time.sleep(1)
