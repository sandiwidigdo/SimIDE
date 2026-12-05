"""Offline Serial Port Scanner Shim (Scans /dev/ttyUSB*, /dev/ttyACM*, /dev/cu.*)."""
import glob
import os

class PortInfo:
    def __init__(self, device, description="USB-Serial Controller", hwid="USB VID:PID=2341:0042"):
        self.device = device
        self.description = description
        self.hwid = hwid

def comports():
    ports = []
    for pat in ("/dev/ttyUSB*", "/dev/ttyACM*", "/dev/cu.usbserial*", "/dev/cu.usbmodem*"):
        for dev in sorted(glob.glob(pat)):
            ports.append(PortInfo(dev, f"Hardware Serial ({os.path.basename(dev)})"))
    return ports
