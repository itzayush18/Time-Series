import os
import sys

# Add the application directory to the Python path
sys.path.insert(0, os.path.dirname(__file__))

from app.main import app
from a2wsgi import ASGIMiddleware

# Phusion Passenger looks for a WSGI application callable named "application"
application = ASGIMiddleware(app)
