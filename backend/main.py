"""
PRIDE (Russian Snack Company) — бэкенд оптового B2B-каталога.

Что делает:
  • отдаёт фронтенд (index.html + app.js) как обычный сайт по ссылке;
  • принимает заказы и заявки на прайс-лист по HTTP и пересылает их в Telegram менеджеру;
  • поднимает Telegram-бота (aiogram 3) в том же процессе — бот служит точкой входа
    в Mini App и отвечает на /start, /help, /id.

Запуск:
    cd backend
    pip install -r requirements.txt
    copy .env.example .env      # и заполнить BOT_TOKEN и MANAGER_CHAT_ID
    python main.py
    # либо: uvicorn main:app --host 0.0.0.0 --port 8000

Важно: запускать в ОДИН воркер (polling + отправка сообщений идут через один Bot).
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import html
import logging
import os
import random
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from urllib.parse import parse_qsl

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    Message,
    MenuButtonWebApp,
    WebAppInfo,
)

# --------------------------------------------------------------------------- #
#                                  Конфигурация                                #
# --------------------------------------------------------------------------- #

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(Path(__file__).resolve().parent / ".env")
load_dotenv(ROOT_DIR / ".env")

BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
MANAGER_CHAT_ID = os.getenv("MANAGER_CHAT_ID", "").strip()
MANAGER_USERNAME = os.getenv("MANAGER_USERNAME", "beer_opt_manager").strip().lstrip("@")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://example.com").strip()
MIN_ORDER_SUM = float(os.getenv("MIN_ORDER_SUM", "5000"))
ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s")
log = logging.getLogger("pride")

# --------------------------------------------------------------------------- #
#                                     Модели                                   #
# --------------------------------------------------------------------------- #


class OrderItem(BaseModel):
    id: str = ""
    name: str
    unit: str = ""
    price: float = 0
    qty: int = Field(gt=0)
    sum: float = 0


class OrderPayload(BaseModel):
    shop: str = Field(min_length=2)
    address: str = Field(min_length=5)
    phone: str = Field(min_length=5)
    payment: str = "Наличные"
    comment: str = ""
    items: List[OrderItem]
    total: float = 0
    weight: float = 0
    positions: int = 0
    units: int = 0
    initData: str = ""
    source: str = "web"


class PricePayload(BaseModel):
    shop: str = Field(min_length=2)
    phone: str = Field(min_length=5)
    initData: str = ""
    source: str = "web"


# --------------------------------------------------------------------------- #
#                                   Telegram                                   #
# --------------------------------------------------------------------------- #

bot: Optional[Bot] = None
dp = Dispatcher()


def manager_chat_ids() -> List[str]:
    """MANAGER_CHAT_ID поддерживает несколько получателей через запятую."""
    return [c.strip() for c in MANAGER_CHAT_ID.split(",") if c.strip()]


async def send_to_manager(text: str) -> bool:
    """Отправляет готовое сообщение всем менеджерам. Возвращает True, если хотя бы один доставлен."""
    if not bot:
        return False
    delivered = False
    for chat_id in manager_chat_ids():
        try:
            await bot.send_message(chat_id=chat_id, text=text, parse_mode=ParseMode.HTML)
            delivered = True
        except Exception as exc:  # noqa: BLE001 — логируем и пробуем следующего
            log.warning("Не удалось отправить сообщение в chat_id=%s: %s", chat_id, exc)
    return delivered


def check_init_data(init_data: str, bot_token: str) -> Optional[dict]:
    """Проверяет подпись initData из Telegram Mini App. Возвращает данные пользователя или None."""
    if not init_data or not bot_token:
        return None
    try:
        pairs = dict(parse_qsl(init_data, keep_blank_values=True))
        received_hash = pairs.pop("hash", "")
        if not received_hash:
            return None
        data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
        secret_key = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
        calculated = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(calculated, received_hash):
            return None
        return {"raw": pairs, "user_id": pairs.get("user", "")}
    except Exception:  # noqa: BLE001
        return None


def telegram_username_from_init_data(init_data: str) -> str:
    """Достаёт @username из проверенного initData (для атрибуции заказа)."""
    import json

    verified = check_init_data(init_data, BOT_TOKEN)
    if not verified:
        return ""
    try:
        user = json.loads(verified["raw"].get("user") or "{}")
    except Exception:  # noqa: BLE001
        return ""
    if user.get("username"):
        return "@" + user["username"]
    return " ".join(x for x in [user.get("first_name"), user.get("last_name")] if x)


# ------------------------------- Обработчики бота ---------------------------- #


@dp.message(F.text == "/start")
async def cmd_start(message: Message) -> None:
    keyboard = None
    if WEBAPP_URL.startswith("https://"):
        keyboard = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="🛒 Открыть оптовый каталог", web_app=WebAppInfo(url=WEBAPP_URL))]]
        )
    await message.answer(
        "👋 <b>PRIDE</b> · Russian Snack Company — оптовые снеки, закуски и детские шоубоксы.\n\n"
        f"• Минимальный заказ — от {money(MIN_ORDER_SUM)}\n"
        "• Бесплатная доставка по региону\n"
        "• Отгрузка со склада за 24 часа\n\n"
        "Соберите корзину в каталоге — накладная придёт менеджеру автоматически.",
        reply_markup=keyboard,
    )


@dp.message(F.text == "/help")
async def cmd_help(message: Message) -> None:
    await message.answer(
        "<b>Как заказать</b>\n"
        "1. Откройте каталог кнопкой ниже или по ссылке.\n"
        "2. Добавьте позиции кнопками «+».\n"
        "3. Заполните точку, адрес и телефон, нажмите «Отправить заказ в Telegram».\n\n"
        f"Вопросы по опту — {('@' + MANAGER_USERNAME) if MANAGER_USERNAME else 'менеджеру'}."
    )


@dp.message(F.text == "/id")
async def cmd_id(message: Message) -> None:
    await message.answer(f"chat_id: <code>{message.chat.id}</code>\nuser_id: <code>{message.from_user.id}</code>")


@dp.message()
async def fallback(message: Message) -> None:
    await message.answer("Нажмите /start, чтобы открыть оптовый каталог.")


# --------------------------------------------------------------------------- #
#                                  Формирование                                #
# --------------------------------------------------------------------------- #


def esc(value: str) -> str:
    return html.escape(value or "")


def money(value: float) -> str:
    return f"{round(value):,} ₽".replace(",", " ")


def make_order_no() -> str:
    return "OP-" + datetime.now().strftime("%d%m") + "-" + str(random.randint(1000, 9999))


def build_order_message(payload: OrderPayload, order_no: str) -> str:
    who = telegram_username_from_init_data(payload.initData)
    source = "Telegram Mini App" if payload.source == "telegram" else "Сайт"

    lines = [
        f"🛒 <b>Новый оптовый заказ №{order_no}</b>",
        "━━━━━━━━━━━━━━━━━━━━",
        f"🏪 <b>Точка / ИП:</b> {esc(payload.shop)}",
        f"📍 <b>Адрес:</b> {esc(payload.address)}",
        f"📞 <b>Телефон:</b> {esc(payload.phone)}",
        f"💳 <b>Оплата:</b> {esc(payload.payment)}",
    ]
    if payload.comment:
        lines.append(f"📝 <b>Комментарий:</b> {esc(payload.comment)}")
    if who:
        lines.append(f"👤 <b>Клиент в TG:</b> {esc(who)}")
    lines.append(f"🌐 <b>Источник:</b> {source}")

    lines += ["━━━━━━━━━━━━━━━━━━━━", "<b>Позиции:</b>"]
    for i, item in enumerate(payload.items, start=1):
        unit = f" ({esc(item.unit)})" if item.unit else ""
        lines.append(f"{i}. {esc(item.name)}{unit} × {item.qty} = <b>{money(item.sum)}</b>")

    lines += [
        "━━━━━━━━━━━━━━━━━━━━",
        f"Позиций: {payload.positions} · Упаковок: {payload.units}",
        f"Вес: {round(payload.weight, 2)} кг",
        f"💰 <b>ИТОГО: {money(payload.total)}</b>",
    ]
    return "\n".join(lines)


def build_price_message(payload: PricePayload) -> str:
    who = telegram_username_from_init_data(payload.initData)
    source = "Telegram Mini App" if payload.source == "telegram" else "Сайт"
    lines = [
        "📄 <b>Заявка на прайс-лист</b>",
        "━━━━━━━━━━━━━━━━━━━━",
        f"🏪 <b>Точка / ИП:</b> {esc(payload.shop)}",
        f"📞 <b>Контакт:</b> {esc(payload.phone)}",
    ]
    if who:
        lines.append(f"👤 <b>Клиент в TG:</b> {esc(who)}")
    lines.append(f"🌐 <b>Источник:</b> {source}")
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
#                                     Запуск                                   #
# --------------------------------------------------------------------------- #


@asynccontextmanager
async def lifespan(app: FastAPI):
    global bot
    if BOT_TOKEN:
        bot = Bot(token=BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))

        # Мини-приложение в кнопке меню чата (если задан https-адрес)
        if WEBAPP_URL.startswith("https://"):
            try:
                await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text="Каталог", web_app=WebAppInfo(url=WEBAPP_URL)))
            except Exception as exc:  # noqa: BLE001
                log.warning("Не удалось установить кнопку меню: %s", exc)

        # Поллинг живёт в том же event loop, что и FastAPI
        polling = asyncio.create_task(dp.start_polling(bot, handle_signals=False))
        app.state.polling = polling
        log.info("Telegram-бот запущен (polling).")
    else:
        log.warning("BOT_TOKEN не задан — приём заказов будет возвращать 503, фронтенд уйдёт в ручную отправку.")

    log.info("Сервер готов: http://127.0.0.1:8000")
    yield

    if bot:
        try:
            await dp.stop_polling()
        except Exception:  # noqa: BLE001
            pass
        await bot.session.close()


app = FastAPI(title="PRIDE — Russian Snack Company · оптовый каталог", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------------------------------------------------------------------------- #
#                                   Статика                                    #
# --------------------------------------------------------------------------- #


@app.get("/", include_in_schema=False)
async def index() -> FileResponse:
    return FileResponse(ROOT_DIR / "index.html", media_type="text/html; charset=utf-8")


@app.get("/app.js", include_in_schema=False)
async def app_js() -> FileResponse:
    return FileResponse(ROOT_DIR / "app.js", media_type="application/javascript; charset=utf-8")


@app.get("/favicon.ico", include_in_schema=False)
async def favicon() -> Response:
    icon = ROOT_DIR / "assets" / "favicon.svg"
    if icon.is_file():
        return FileResponse(icon, media_type="image/svg+xml")
    return Response(status_code=204)


@app.get("/assets/{filename}", include_in_schema=False)
async def asset(filename: str) -> FileResponse:
    path = ROOT_DIR / "assets" / Path(filename).name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Файл не найден")
    return FileResponse(path)

# --------------------------------------------------------------------------- #
#                                      API                                     #
# --------------------------------------------------------------------------- #


@app.get("/api/health")
async def health() -> dict:
    return {
        "ok": True,
        "bot_configured": bool(BOT_TOKEN),
        "manager_configured": bool(MANAGER_CHAT_ID),
        "min_order_sum": MIN_ORDER_SUM,
    }


@app.post("/api/order")
async def create_order(payload: OrderPayload) -> dict:
    if not payload.items:
        raise HTTPException(status_code=400, detail="Корзина пуста")

    # Пересчитываем суммы на сервере — клиентским данным не доверяем
    total = 0.0
    units = 0
    for item in payload.items:
        item.sum = round(item.price * item.qty, 2)
        total += item.sum
        units += item.qty
    payload.total = round(total, 2)
    payload.positions = len(payload.items)
    payload.units = units

    if payload.total < MIN_ORDER_SUM:
        raise HTTPException(
            status_code=400,
            detail=f"Минимальный заказ — {int(MIN_ORDER_SUM)} ₽. Не хватает {int(MIN_ORDER_SUM - payload.total)} ₽.",
        )

    if not (BOT_TOKEN and MANAGER_CHAT_ID):
        raise HTTPException(status_code=503, detail="Telegram не настроен на сервере")

    order_no = make_order_no()
    delivered = await send_to_manager(build_order_message(payload, order_no))
    if not delivered:
        raise HTTPException(status_code=502, detail="Не удалось доставить заказ в Telegram")

    log.info("Заказ %s на %s ₽ отправлен менеджеру", order_no, payload.total)
    return {"ok": True, "order_no": order_no, "total": payload.total}


@app.post("/api/price")
async def request_price(payload: PricePayload) -> dict:
    if not (BOT_TOKEN and MANAGER_CHAT_ID):
        raise HTTPException(status_code=503, detail="Telegram не настроен на сервере")

    delivered = await send_to_manager(build_price_message(payload))
    if not delivered:
        raise HTTPException(status_code=502, detail="Не удалось доставить заявку в Telegram")

    log.info("Заявка на прайс-лист от %s отправлена", payload.shop)
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")), log_level="info")
