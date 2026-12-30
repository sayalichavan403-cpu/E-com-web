import json
from pathlib import Path
from typing import Optional

PRODUCTS_PATH = Path(__file__).resolve().parent / "products.json"


def load_products() -> list[dict]:
    with PRODUCTS_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def get_products() -> list[dict]:
    return load_products()


def get_product(product_id: str) -> Optional[dict]:
    return next((p for p in load_products() if p["id"] == product_id), None)


def get_categories() -> list[str]:
    return sorted({p["category"] for p in load_products()})


def select_relevant_products(message: str, limit: int = 8) -> list[dict]:
    products = load_products()
    query = message.lower()
    keywords = [
        word for word in query.replace(",", " ").replace("₹", " ").split()
        if len(word) >= 3
    ]
    category_names = {p["category"].lower() for p in products}
    mentioned_categories = [c for c in category_names if c in query]

    relevant = []
    for product in products:
        searchable = " ".join([
            product["name"], product["description"], product["category"]
        ]).lower()
        score = sum(1 for word in keywords if word in searchable)
        if mentioned_categories and product["category"].lower() in mentioned_categories:
            score += 5
        if score:
            relevant.append((score, product))

    relevant.sort(key=lambda item: (item[0], item[1]["rating"]), reverse=True)
    selected = [product for _, product in relevant[:limit]]
    if not selected:
        selected = products[:limit]
    return selected
