import base64
import io
import math
import re
import struct
import time
from decimal import Decimal

import qrcode

_MASK = 0xFFFFFFFF
_SHIFTS = ((7, 12, 17, 22), (5, 9, 14, 20), (4, 11, 16, 23), (6, 10, 15, 21))
_CONSTANTS = tuple(int(abs(math.sin(i + 1)) * 2**32) for i in range(64))


def md5_hex(data: bytes) -> str:
    """RFC 1321 digest used only as Bakong's QR lookup identifier."""
    padded = data + b"\x80" + bytes((55 - len(data)) % 64) + struct.pack("<Q", len(data) * 8)
    state = (0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476)
    for words in struct.iter_unpack("<16I", padded):
        a, b, c, d = state
        for i, constant in enumerate(_CONSTANTS):
            if i < 16:
                f, index = (b & c) | (~b & d), i
            elif i < 32:
                f, index = (b & d) | (c & ~d), (5 * i + 1) % 16
            elif i < 48:
                f, index = b ^ c ^ d, (3 * i + 5) % 16
            else:
                f, index = c ^ (b | ~d), (7 * i) % 16
            shift = _SHIFTS[i // 16][i % 4]
            x = (a + f + constant + words[index]) & _MASK
            rotated = (x << shift) | (x >> (32 - shift))
            a, b, c, d = d, (b + rotated) & _MASK, b, c
        state = tuple((old + new) & _MASK for old, new in zip(state, (a, b, c, d)))
    return struct.pack("<4I", *state).hex()


def tlv(tag: str, value: str) -> str:
    length = len(value.encode("utf-8"))
    if not re.fullmatch(r"[0-9]{2}", tag) or not 1 <= length <= 99:
        raise ValueError("KHQR tags require two digits and values of 1–99 bytes")
    return f"{tag}{length:02d}{value}"


def crc16_ccitt_false(data: bytes) -> str:
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xFFFF if crc & 0x8000 else (crc << 1) & 0xFFFF
    return f"{crc:04X}"


def build_khqr(*, account_id: str, amount: Decimal, currency: str, bill_number: str,
               expiry_unix: int, merchant_name: str, merchant_city: str) -> tuple[str, str]:
    """Dynamic individual KHQR with creation and expiry in milliseconds."""
    if not re.fullmatch(r"[^@\s]+@[^@\s]+", account_id):
        raise ValueError("Invalid Bakong account ID")
    for value, limit in ((account_id, 32), (merchant_name, 25), (merchant_city, 15), (bill_number, 25)):
        if not value.strip() or len(value) > limit or not value.isascii() or not value.isprintable():
            raise ValueError("Invalid KHQR account, merchant or bill field")
    if currency not in {"KHR", "USD"} or not amount.is_finite() or amount <= 0:
        raise ValueError("A positive USD or KHR amount is required")
    scale = 0 if currency == "KHR" else 2
    formatted = f"{amount:.{scale}f}"
    if Decimal(formatted) != amount or len(formatted) > 13:
        raise ValueError("Invalid KHQR amount precision or length")
    created_ms = int(time.time() * 1000)
    expiry_ms = int(expiry_unix) * 1000
    if expiry_ms <= created_ms or len(str(expiry_ms)) != 13:
        raise ValueError("Invalid KHQR expiry")
    timestamps = tlv("00", str(created_ms)) + tlv("01", str(expiry_ms))
    payload = (
        tlv("00", "01") + tlv("01", "12") + tlv("29", tlv("00", account_id))
        + tlv("52", "5999") + tlv("53", "116" if currency == "KHR" else "840")
        + tlv("54", formatted) + tlv("58", "KH") + tlv("59", merchant_name)
        + tlv("60", merchant_city) + tlv("62", tlv("01", bill_number))
        + tlv("99", timestamps) + "6304"
    )
    qr = payload + crc16_ccitt_false(payload.encode("ascii"))
    return qr, md5_hex(qr.encode("ascii"))


def qr_png(payload: str) -> bytes:
    stream = io.BytesIO()
    qrcode.make(payload).save(stream, format="PNG")
    return stream.getvalue()


def qr_data_url(payload: str) -> str:
    return "data:image/png;base64," + base64.b64encode(qr_png(payload)).decode()
