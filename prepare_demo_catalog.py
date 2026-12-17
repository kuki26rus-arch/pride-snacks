import json
import os
import random
from playwright.sync_api import sync_playwright

def main():
    catalog_path = "catalog.json"
    if not os.path.exists(catalog_path):
        print("catalog.json not found!")
        return

    with open(catalog_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)

    print(f"Loaded {len(catalog)} items from catalog.json")

    images_dir = "images"
    os.makedirs(images_dir, exist_ok=True)

    # Let's inspect the page via playwright to see how items and images are structured
    url = "https://b2b.moysklad.ru/public/wPqBWBKmtpoL"
    print(f"Opening {url} with Playwright...")

    scraped_images = {} # title or index -> image url

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="C:\\Users\\User\\AppData\\Local\\ms-playwright\\chromium-1259\\chrome-win\\chrome.exe", headless=True)
        page = browser.new_page()
        page.goto(url, timeout=60000)
        
        # Wait for products to load
        try:
            page.wait_for_selector(".goods-item, .b-good-item, [class*='good'], [class*='item']", timeout=15000)
        except Exception as e:
            print("Timeout waiting for specific selector, waiting a bit more...", e)
            page.wait_for_timeout(5000)

        # Scroll down to load all items if lazy loaded
        for _ in range(10):
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            page.wait_for_timeout(1000)

        # Extract items from the page
        # Let's evaluate script to get all product cards with their title and image src
        cards_data = page.evaluate("""() => {
            const items = [];
            // Try different possible selectors for MoySklad public catalog items
            let nodes = document.querySelectorAll('.b-good-item, .goods-item, [class*="good-item"], [class*="ProductCard"], [class*="good"]');
            if (nodes.length === 0) {
                nodes = document.querySelectorAll('div');
            }
            nodes.forEach(node => {
                const titleEl = node.querySelector('.b-good-item__title, .goods-item__title, [class*="title"], h3, h4');
                const imgEl = node.querySelector('img');
                if (titleEl) {
                    const title = titleEl.innerText.trim();
                    let imgSrc = '';
                    if (imgEl) {
                        imgSrc = imgEl.src || imgEl.getAttribute('data-src') || '';
                    }
                    if (title) {
                        items.push({ title, imgSrc });
                    }
                }
            });
            return items;
        }""")

        print(f"Scraped {len(cards_data)} card elements from page.")
        
        # Build mapping from exact title or similar title to image src
        for card in cards_data:
            t = card['title']
            src = card['imgSrc']
            if src and not 'icon' in src and not 'logo' in src and not 'placeholder' in src:
                scraped_images[t] = src

        browser.close()

    print(f"Found {len(scraped_images)} valid product images from scraping.")

    # Fallback logo
    default_logo = "assets/logo.png"
    if not os.path.exists(default_logo):
        # check if logo.svg exists, copy or use it
        if os.path.exists("assets/logo.svg"):
            default_logo = "assets/logo.svg"

    updated_count = 0
    downloaded_count = 0

    import requests

    for i, item in enumerate(catalog):
        title = item.get("title", "")
        category = item.get("category", "")
        
        # 1. Image handling
        # Try exact match or partial match in scraped_images
        img_url = scraped_images.get(title)
        if not img_url:
            # Try fuzzy match
            for st, s_url in scraped_images.items():
                if title.lower() in st.lower() or st.lower() in title.lower():
                    img_url = s_url
                    break

        image_path = ""
        if img_url and img_url.startswith("http"):
            try:
                resp = requests.get(img_url, timeout=10)
                if resp.status_code == 200:
                    ext = "jpg"
                    if "png" in img_url:
                        ext = "png"
                    elif "webp" in img_url:
                        ext = "webp"
                    
                    filename = f"prod_{i+1}_{random.randint(1000,9999)}.{ext}"
                    local_img_path = os.path.join(images_dir, filename)
                    with open(local_img_path, "wb") as img_f:
                        img_f.write(resp.content)
                    image_path = f"images/{filename}"
                    downloaded_count += 1
            except Exception as e:
                pass

        if not image_path:
            image_path = default_logo

        item["image"] = image_path

        # 2. Generate price_5 based on category
        cat_lower = category.lower()
        if "кассов" in cat_lower or "жвачки" in cat_lower or "love is" in cat_lower or "chunga" in cat_lower:
            base_price = random.randint(18, 55) * 10
        elif "снек" in cat_lower or "рыб" in cat_lower or "орек" in cat_lower or "сухарик" in cat_lower or "чипс" in cat_lower:
            base_price = random.randint(45, 140) * 10
        else:
            base_price = random.randint(25, 90) * 10

        # Ensure multiple of 10
        base_price = round(base_price / 10) * 10

        # 3. Calculate 5 price columns
        # price_5 (Базовый — 100%)
        # price_4 (Мелкий опт — -5%) -> 95%
        # price_3 (Средний опт — -10%) -> 90%
        # price_2 (Крупный опт — -15%) -> 85%
        # price_1 (Дистрибьютор — -22%) -> 78%
        
        p5 = base_price
        p4 = round(base_price * 0.95 / 10) * 10
        p3 = round(base_price * 0.90 / 10) * 10
        p2 = round(base_price * 0.85 / 10) * 10
        p1 = round(base_price * 0.78 / 10) * 10

        item["price_5"] = p5
        item["price_4"] = p4
        item["price_3"] = p3
        item["price_2"] = p2
        item["price_1"] = p1
        
        # also keep legacy price field if needed or set it to price_5 string/number
        item["price"] = str(p5)

        updated_count += 1

    with open(catalog_path, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)

    print(f"Successfully processed {updated_count} items!")
    print(f"Downloaded {downloaded_count} real images into {images_dir}/")
    print(f"Updated {catalog_path}")

if __name__ == "__main__":
    main()
