import os
import re
import json
import time
import requests
from playwright.sync_api import sync_playwright

def download_real_photos():
    url = "https://wpqbwbkmtpol.moysklad.shop/catalog"
    assets_dir = "assets/products"
    if not os.path.exists(assets_dir):
        os.makedirs(assets_dir)

    fallback_img = "assets/logo.png"
    
    scraped_data = {}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        
        # Перехват ответов API для надежности (опционально, но лучше через DOM для заголовка)
        page.goto(url, wait_until="networkidle")
        
        # Прокрутка до конца страницы
        last_height = page.evaluate("document.body.scrollHeight")
        while True:
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            time.sleep(2)
            new_height = page.evaluate("document.body.scrollHeight")
            if new_height == last_height:
                break
            last_height = new_height

        # Сбор данных о товарах
        # Обычно в Moysklad shop товары в блоках с классом или селектором. 
        # Будем искать элементы, содержащие название и картинку.
        product_elements = page.query_selector_all(".product-card, [class*='product-card'], .catalog-item")
        
        # Если не нашли по специфичным классам, попробуем более общий подход
        if not product_elements:
            product_elements = page.query_selector_all("div[class*='item'], div[class*='product']")

        for i, el in enumerate(product_elements):
            try:
                title_el = el.query_selector("h3, .title, [class*='title'], .name")
                if not title_el: continue
                title = title_el.inner_text().strip()
                
                img_el = el.query_selector("img")
                img_url = img_el.get_attribute("src") if img_el else None
                
                # Категория обычно выше в иерархии или в хлебных крошках, но для Moysklad shop 
                # часто она есть в атрибутах или соседних элементах. 
                # Попробуем найти категорию. Если нет, оставим как есть.
                cat_el = el.query_selector(".category, [class*='category']")
                category = cat_el.inner_text().strip() if cat_el else "Другое"
                
                # Очистка категории
                category = re.sub(r'^\d+\.\s*', '', category)
                
                if title:
                    scraped_data[title] = {
                        "category": category,
                        "img_url": img_url
                    }
            except:
                continue
        
        browser.close()

    # Загрузка и обновление catalog.json
    catalog_json_path = "catalog.json"
    catalog_js_path = "catalog.js"
    
    if not os.path.exists(catalog_json_path):
        # Если файла нет (хотя по заданию он "существующий"), создадим пустой список
        current_catalog = []
    else:
        with open(catalog_json_path, 'r', encoding='utf-8') as f:
            current_catalog = json.load(f)

    downloaded_count = 0
    updated_catalog = []

    for item in current_catalog:
        title = item.get("title") or item.get("name")
        if title in scraped_data:
            data = scraped_data[title]
            
            # Скачивание фото
            img_url = data["img_url"]
            local_img_path = f"assets/products/item_{downloaded_count + 1}.jpg"
            
            success = False
            if img_url:
                try:
                    # Добавление протокола если ссылка относительная
                    if img_url.startswith("//"):
                        img_url = "https:" + img_url
                    elif img_url.startswith("/"):
                        img_url = "https://wpqbwbkmtpol.moysklad.shop" + img_url
                        
                    response = requests.get(img_url, timeout=10)
                    if response.status_code == 200:
                        with open(local_img_path, 'wb') as f:
                            f.write(response.content)
                        item["image"] = local_img_path
                        success = True
                        downloaded_count += 1
                except:
                    pass
            
            if not success:
                item["image"] = fallback_img
            
            # Обновление категории
            item["category"] = data["category"]
            
        updated_catalog.append(item)

    # Сохранение обновленного catalog.json
    with open(catalog_json_path, 'w', encoding='utf-8') as f:
        json.dump(updated_catalog, f, ensure_ascii=False, indent=2)

    # Перезапись catalog.js
    with open(catalog_js_path, 'w', encoding='utf-8') as f:
        f.write(f"window.CATALOG_DATA = {json.dumps(updated_catalog, ensure_ascii=False, indent=2)};")

    print(downloaded_count)

if __name__ == "__main__":
    download_real_photos()
