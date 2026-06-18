import asyncio
import json
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import init_db, close_db
from tortoise import Tortoise

async def run_showcase():
    print("==================================================")
    print("STARTING TIME SERIES LEADERBOARD SHOWCASE")
    print("==================================================")
    
    # 1. Initialize Tortoise & seed database (Lifespan handles this, but we force initialization for safety)
    print("\n[DB] Initializing database and applying mock seeds...")
    await init_db()
    await Tortoise.generate_schemas()
    
    # We import and call main's seeding to guarantee data is present
    from app.main import seed_tasks_and_metrics, seed_mock_data
    await seed_tasks_and_metrics()
    await seed_mock_data()
    print("[DB] Database populated successfully!")

    # 2. Start ASGITransport Client
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        
        # Route 1: Health Check
        print("\n[GET] /health")
        res = await client.get("/health")
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))
        
        # Route 2: List Tasks
        print("\n[GET] /tasks")
        res = await client.get("/tasks")
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json()[:2], indent=2))
        print("... (showing top 2 tasks)")

        # Route 3: List Models
        print("\n[GET] /models")
        res = await client.get("/models")
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))

        # Route 4: List Datasets
        print("\n[GET] /datasets")
        res = await client.get("/datasets")
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))

        # Route 5: Submit New Result
        print("\n[POST] /results (Submitting new result for DLinear on Weather)")
        new_result_payload = {
            "model_name": "DLinear",
            "dataset_name": "Weather",
            "task_name": "classification",
            "metric_name": "Accuracy",
            "value": 0.925  # Beats PatchTST's 0.885!
        }
        res = await client.post("/results", json=new_result_payload)
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))

        # Route 6: Leaderboard (MSE on ETTh1 - Ascending Sort)
        print("\n[GET] /leaderboard (Task: long_term_forecasting, Dataset: ETTh1, Metric: MSE)")
        res = await client.get("/leaderboard", params={
            "task": "long_term_forecasting",
            "dataset": "ETTh1",
            "metric": "MSE"
        })
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))

        # Route 7: Leaderboard (Accuracy on Weather - Descending Sort, should show DLinear rank 1 now!)
        print("\n[GET] /leaderboard (Task: classification, Dataset: Weather, Metric: Accuracy)")
        res = await client.get("/leaderboard", params={
            "task": "classification",
            "dataset": "Weather",
            "metric": "Accuracy"
        })
        print(f"Status: {res.status_code}")
        print(json.dumps(res.json(), indent=2))

    # 3. Teardown DB connection
    await close_db()
    print("\n==================================================")
    print("SHOWCASE COMPLETED SUCCESSFULLY")
    print("==================================================")

if __name__ == "__main__":
    asyncio.run(run_showcase())
