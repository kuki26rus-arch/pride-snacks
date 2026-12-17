import json
import time
from playwright.sync_api import sync_playwright

def parse_b2b():
    url = "https://b2b.moysklad.ru/public/wPqBWBKmtpoL"
    print(f"Opening {url}...")
    
    json_responses = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        # 1. Подписываемся на событие response и сохраняем JSON-ответы, содержащие массивы товаров
        def handle_response(response):
            try:
                if response.headers.get("content-type", "").startswith("application/json"):
                    data = response.json()
                    if isinstance(data, (dict, list)):
                        # Проверяем, есть ли ключи rows, items, products или price (либо если это список/словарь с товарами)
                        text_data = json.dumps(data)
                        if any(k in text_data for k in ["rows", "items", "products", "price"]):
                            json_responses.append(data)
            except Exception:
                pass

        page.on("response", handle_response)

        # 2. Переходим на страницу, дожидаемся networkidle, прокручиваем вниз и ждем 3 секунды
        page.goto(url, wait_until="networkidle", timeout=60000)
        print("Page loaded, scrolling down...")

        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        time.sleep(3)

        # 3. Извлекаем товары из перехваченных JSON-ответов, а также со страницы (название, цена, категория, ссылка на фото)
        extracted_products = []

        # Парсим перехваченные JSON
        for resp in json_responses:
            # Рекурсивно или итеративно ищем массивы/объекты товаров
            items_list = []
            if isinstance(resp, list):
                items_list = resp
            elif isinstance(resp, dict):
                for key in ["rows", "items", "products", "data", "content"]:
                    if key in resp and isinstance(resp[key], list):
                        items_list = resp[key]
                        break
                if not items_list:
                    # Если корень сам по себе содержит товары
                    items_list = [resp]

            for item in items_list:
                if isinstance(item, dict):
                    name = item.get("name") or item.get("title") or item.get("article") or ""
                    price = item.get("salePrices") or item.get("price") or item.get("minPrice") or ""
                    if isinstance(price, list) and len(price) > 0:
                        if isinstance(price[0], dict):
                            price = price[0].get("value") or price[0].get("price") or str(price[0])
                    category = item.get("folder") or item.get("category") or item.get("group") or ""
                    if isinstance(category, dict):
                        category = category.get("name", "")
                    
                    images = item.get("images") or item.get("image") or item.get("photos") or []
                    image_url = ""
                    if isinstance(images, list) and len(images) > 0:
                        if isinstance(images[0], dict):
                            image_url = images[0].get("miniUrl") or images[0].get("tinyUrl") or images[0].get("url") or ""
                        elif isinstance(images[0], str):
                            image_url = images[0]
                    elif isinstance(images, str):
                        image_url = images

                    if name or price or image_url:
                        extracted_products.append({
                            "title": str(name),
                            "price": str(price),
                            "category": str(category),
                            "image": str(image_url)
                        })

        # Дополняем/собираем данные из видимого текста и тегов <img> на странице
        dom_products = page.evaluate("""() => {
            const items = [];
            const cards = document.querySelectorAll('.b2b-product-card, [class*="ProductCard"], [class*="card"], [class*="item"], [class*="product"]');
            
            cards.forEach(card => {
                const titleEl = card.querySelector('.b2b-product-card__title, [class*="title"], [class*="name"], h3, h4, span');
                const title = titleEl ? titleEl.innerText.trim() : "";
                
                const priceEl = card.querySelector('.b2b-product-card__price, [class*="price"], [class*="cost"]');
                const price = priceEl ? priceEl.innerText.trim() : "";
                
                const catEl = card.querySelector('[class*="category"], [class*="group"], [class*="folder"]');
                const category = catEl ? catEl.innerText.trim() : "";

                const imgEl = card.querySelector('img');
                let image = "";
                if (imgEl) {
                    image = imgEl.src || imgEl.getAttribute('data-src') || imgEl.getAttribute('data-srcset') || "";
                }
                
                if (title || price || image) {
                    items.push({
                        title: title,
                        price: price,
                        category: category,
                        image: image
                    });
                }
            });

            if (items.length === 0) {
                const allImgs = document.querySelectorAll('img');
                allImgs.forEach(img => {
                    const src = img.src;
                    if (src && !src.includes('data:image')) {
                        let parent = img.closest('div');
                        let text = parent ? parent.innerText.trim().split('\\n')[0] : "";
                        items.push({
                            title: text,
                            price: "",
                            category: "",
                            image: src
                        });
                    }
                });
            }
            return items;
        }""")

        for dp in dom_products:
            extracted_products.append(dp)

        # Дедупликация по названию и фото
        seen = set()
        unique_products = []
        for p_item in extracted_products:
            title = p_item.get("title", "").strip()
            image = p_item.get("image", "").strip()
            # Пропускаем пустые или служебные записи
            if not title and not image:
                continue
            key = (title, image)
            if key not in seen:
                seen.add(key)
                unique_products.append(p_item)

        # Сохраняем в catalog.json
        with open("catalog.json", "w", encoding="utf-8") as f:
            json.dump(unique_products, f, ensure_ascii=False, indent=2)

        count = len(unique_products)
        print(f"Количество собранных позиций: {count}")
        browser.close()

if __name__ == "__main__":
    parse_b2b()

