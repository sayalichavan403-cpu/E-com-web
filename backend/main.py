from collections import defaultdict, deque
import time
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

try:
    from .ai_service import generate_chat_response
    from .config import RATE_LIMIT, RATE_WINDOW
    from .product_service import (
        get_categories,
        get_product,
        get_products,
        select_relevant_products,
    )
except ImportError:
    from ai_service import generate_chat_response
    from config import RATE_LIMIT, RATE_WINDOW
    from product_service import (
        get_categories,
        get_product,
        get_products,
        select_relevant_products,
    )

logger = logging.getLogger(__name__)

app = FastAPI(title="ShopSmart AI", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

request_history: dict[str, deque] = defaultdict(deque)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)


class ChatResponse(BaseModel):
    response: str


class ProductResponse(BaseModel):
    id: str
    name: str
    description: str
    price: float
    category: str
    rating: float
    stock: int
    image: str


def is_rate_limited(ip: str) -> bool:
    now = time.monotonic()
    timestamps = request_history[ip]
    while timestamps and now - timestamps[0] >= RATE_WINDOW:
        timestamps.popleft()
    if len(timestamps) >= RATE_LIMIT:
        return True
    timestamps.append(now)
    return False


@app.exception_handler(HTTPException)
async def http_error_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "ShopSmart AI"}


@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    svg = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="16" fill="#315cf4"/>
<path d="M17 20h30l-3 24H20z" fill="#fff"/>
<circle cx="24" cy="49" r="3" fill="#7c4dff"/>
<circle cx="40" cy="49" r="3" fill="#7c4dff"/>
</svg>"""
    return Response(content=svg, media_type="image/svg+xml")


@app.get("/")
async def root():
    return {
        "service": "ShopSmart AI",
        "message": "Backend is running",
        "frontend": "Open frontend/index.html or run the frontend HTTP server",
        "documentation": "/docs",
    }


@app.get("/api/products", response_model=list[ProductResponse])
async def products():
    return get_products()


@app.get("/api/products/{product_id}", response_model=ProductResponse)
async def product(product_id: str):
    item = get_product(product_id)
    if not item:
        raise HTTPException(status_code=404, detail="Product not found")
    return item


@app.get("/api/categories")
async def categories():
    return {"categories": get_categories()}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest, request: Request):
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be empty")

    ip = request.client.host if request.client else "unknown"
    if is_rate_limited(ip):
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait a minute and try again.",
        )

    relevant_products = select_relevant_products(message)
    try:
        answer = await generate_chat_response(message, relevant_products)
    except TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="The shopping assistant took longer than expected. Please try again.",
        )
    except RuntimeError as exc:
        detail = str(exc)
        if "quota" in detail.lower() or "exhausted" in detail.lower():
            detail = "Gemini API quota is currently exhausted. Please try again later."
        raise HTTPException(status_code=503, detail=detail)
    except Exception as exc:
        logger.exception("Gemini chat request failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="The shopping assistant is temporarily unavailable. Please try again.",
        )
    return {"response": answer}
