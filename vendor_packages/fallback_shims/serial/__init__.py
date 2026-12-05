"""Offline PySerial Compatibility Module for SimIDE Studio."""
__version__ = "3.5.simide"

class SerialException(IOError):
    pass

class Serial:
    def __init__(self, port=None, baudrate=115200, timeout=1.0, **kwargs):
        self.port = port
        self.baudrate = baudrate
        self.timeout = timeout
        self.is_open = bool(port)
        self._rx_buf = bytearray()

    def open(self):
        self.is_open = True

    def close(self):
        self.is_open = False

    def write(self, data: bytes) -> int:
        return len(data) if data else 0

    def readline(self) -> bytes:
        return b""

    def read(self, size: int = 1) -> bytes:
        return b""
