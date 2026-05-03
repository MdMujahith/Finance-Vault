from slowapi import Limiter
from slowapi.util import get_remote_address

# This creates a single, shared rate limiter for the whole app
limiter = Limiter(key_func=get_remote_address)