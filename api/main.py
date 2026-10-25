from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from db import init_and_seed_db
from routers.user_router import router as user_router
from routers.food_router import router as food_router
from routers.logged_food_router import router as logged_food_router
from routers.weight_router import router as weight_router
from routers.target_router import router as target_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Run init.sql and seed.sql at every FastAPI app startup
    init_and_seed_db()
    yield


app = FastAPI(title="Nutridex API", lifespan=lifespan)

# Enable CORS for frontend development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(user_router)
app.include_router(food_router)
app.include_router(logged_food_router)
app.include_router(weight_router)
app.include_router(target_router)


@app.get("/")
def read_root():
    return {"message": "Nutridex API is running"}
