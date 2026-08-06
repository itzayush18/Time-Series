import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app

@pytest.mark.asyncio
async def test_health():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}

@pytest.mark.asyncio
async def test_tasks_seeded():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/tasks")
    assert response.status_code == 200
    tasks = response.json()
    assert len(tasks) == 5
    task_names = [t["name"] for t in tasks]
    assert "long_term_forecasting" in task_names
    assert "classification" in task_names

@pytest.mark.asyncio
async def test_models_flow():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Create model
        model_payload = {
            "name": "Informer",
            "description": "An efficient transformer for long sequence time-series forecasting",
            "paper_url": "https://arxiv.org/abs/2012.07436",
            "github_url": "https://github.com/zhouhaoyi/Informer2020"
        }
        res_post = await ac.post("/models", json=model_payload)
        assert res_post.status_code == 201
        data = res_post.json()
        assert data["name"] == "Informer"
        assert "id" in data

        # Try to register duplicate model name
        res_post_dup = await ac.post("/models", json=model_payload)
        assert res_post_dup.status_code == 400
        assert "already registered" in res_post_dup.json()["detail"]

        # List models
        res_get = await ac.get("/models")
        assert res_get.status_code == 200
        models_list = res_get.json()
        assert len(models_list) == 1
        assert models_list[0]["name"] == "Informer"

@pytest.mark.asyncio
async def test_datasets_flow():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Create dataset
        dataset_payload = {
            "name": "ETTh1",
            "domain": "Electricity",
            "description": "Electricity Transformer Temperature dataset",
            "time_series_count": 7
        }
        res_post = await ac.post("/datasets", json=dataset_payload)
        assert res_post.status_code == 201
        data = res_post.json()
        assert data["name"] == "ETTh1"
        assert data["time_series_count"] == 7

        # Try duplicate
        res_post_dup = await ac.post("/datasets", json=dataset_payload)
        assert res_post_dup.status_code == 400

        # List datasets
        res_get = await ac.get("/datasets")
        assert res_get.status_code == 200
        datasets_list = res_get.json()
        assert len(datasets_list) == 1
        assert datasets_list[0]["name"] == "ETTh1"

@pytest.mark.asyncio
async def test_results_and_leaderboard():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Create Models
        await ac.post("/models", json={"name": "PatchTST", "description": "Channel-independence"})
        await ac.post("/models", json={"name": "DLinear", "description": "Linear mapping"})
        await ac.post("/models", json={"name": "Informer", "description": "Transformer variant"})

        # 2. Create Dataset
        await ac.post("/datasets", json={"name": "ETTh1", "domain": "Power", "time_series_count": 7})

        # 3. Post Results for MSE (lower_is_better = False)
        # PatchTST: 0.35
        # DLinear: 0.38
        # Informer: 0.42
        results_to_post = [
            {
                "model_name": "PatchTST",
                "dataset_name": "ETTh1",
                "task_name": "long_term_forecasting",
                "metric_name": "MSE",
                "value": 0.35,
                "prediction_horizon": 96,
                "lookback_window": 512
            },
            {
                "model_name": "DLinear",
                "dataset_name": "ETTh1",
                "task_name": "long_term_forecasting",
                "metric_name": "MSE",
                "value": 0.38,
                "prediction_horizon": 96,
                "lookback_window": 512
            },
            {
                "model_name": "Informer",
                "dataset_name": "ETTh1",
                "task_name": "long_term_forecasting",
                "metric_name": "MSE",
                "value": 0.42,
                "prediction_horizon": 96,
                "lookback_window": 512
            }
        ]

        for res in results_to_post:
            post_res = await ac.post("/results", json=res)
            assert post_res.status_code == 201

        # 4. Check Leaderboard for MSE (should sort ascending: PatchTST (0.35) -> DLinear (0.38) -> Informer (0.42))
        res_leaderboard = await ac.get(
            "/leaderboard",
            params={"task": "long_term_forecasting", "dataset": "ETTh1", "metric": "MSE"}
        )
        assert res_leaderboard.status_code == 200
        leaderboard = res_leaderboard.json()
        assert len(leaderboard) == 3
        
        # Check rankings
        assert leaderboard[0]["rank"] == 1
        assert leaderboard[0]["model_name"] == "PatchTST"
        assert leaderboard[0]["score"] == 0.35

        assert leaderboard[1]["rank"] == 2
        assert leaderboard[1]["model_name"] == "DLinear"
        assert leaderboard[1]["score"] == 0.38

        assert leaderboard[2]["rank"] == 3
        assert leaderboard[2]["model_name"] == "Informer"
        assert leaderboard[2]["score"] == 0.42

        # 5. Post Results for Accuracy (higher_is_better = True)
        # PatchTST: 0.85
        # DLinear: 0.88
        # Informer: 0.79
        results_acc = [
            {
                "model_name": "PatchTST",
                "dataset_name": "ETTh1",
                "task_name": "classification",
                "metric_name": "Accuracy",
                "value": 0.85
            },
            {
                "model_name": "DLinear",
                "dataset_name": "ETTh1",
                "task_name": "classification",
                "metric_name": "Accuracy",
                "value": 0.88
            },
            {
                "model_name": "Informer",
                "dataset_name": "ETTh1",
                "task_name": "classification",
                "metric_name": "Accuracy",
                "value": 0.79
            }
        ]

        for res in results_acc:
            post_res = await ac.post("/results", json=res)
            assert post_res.status_code == 201

        # 6. Check Leaderboard for Accuracy (should sort descending: DLinear (0.88) -> PatchTST (0.85) -> Informer (0.79))
        res_leaderboard_acc = await ac.get(
            "/leaderboard",
            params={"task": "classification", "dataset": "ETTh1", "metric": "Accuracy"}
        )
        assert res_leaderboard_acc.status_code == 200
        leaderboard_acc = res_leaderboard_acc.json()
        assert len(leaderboard_acc) == 3

        assert leaderboard_acc[0]["rank"] == 1
        assert leaderboard_acc[0]["model_name"] == "DLinear"
        assert leaderboard_acc[0]["score"] == 0.88

        assert leaderboard_acc[1]["rank"] == 2
        assert leaderboard_acc[1]["model_name"] == "PatchTST"
        assert leaderboard_acc[1]["score"] == 0.85

        assert leaderboard_acc[2]["rank"] == 3
        assert leaderboard_acc[2]["model_name"] == "Informer"
        assert leaderboard_acc[2]["score"] == 0.79

@pytest.mark.asyncio
async def test_invalid_lookups():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Invalid model lookup
        res = await ac.post(
            "/results",
            json={
                "model_name": "FakeModel",
                "dataset_name": "ETTh1",
                "task_name": "long_term_forecasting",
                "metric_name": "MSE",
                "value": 0.5
            }
        )
        assert res.status_code == 400
        assert "Model with name 'FakeModel' does not exist." in res.json()["detail"]


def test_timesnet_first_in_seed_dict():
    import ast
    with open("app/seed.py", "r", encoding="utf-8") as f:
        source = f.read()
    tree = ast.parse(source)
    
    # Find the seed_mock_data function
    func_node = None
    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncFunctionDef) and node.name == "seed_mock_data":
            func_node = node
            break
            
    assert func_node is not None, "seed_mock_data function not found in app/seed.py"
    
    # Find the models_to_seed dictionary definition
    dict_node = None
    for node in ast.walk(func_node):
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "models_to_seed":
                    if isinstance(node.value, ast.Dict):
                        dict_node = node.value
                        break
    
    assert dict_node is not None, "models_to_seed dict not found in seed_mock_data"
    assert len(dict_node.keys) > 0, "models_to_seed dict is empty"
    
    # Verify the first key is "TimesNET"
    first_key_node = dict_node.keys[0]
    assert isinstance(first_key_node, ast.Constant) or isinstance(first_key_node, ast.Str)
    first_key_val = first_key_node.value if hasattr(first_key_node, "value") else first_key_node.s
    assert first_key_val == "TimesNET", f"Expected 'TimesNET' to be the first model in models_to_seed, got '{first_key_val}'"


@pytest.mark.asyncio
async def test_mase_and_owa_seeded():
    # MASE and OWA should be in Metric
    from app.models.models import Metric
    mase = await Metric.filter(name="MASE").first()
    owa = await Metric.filter(name="OWA").first()
    assert mase is not None
    assert owa is not None
    assert mase.higher_is_better is False
    assert owa.higher_is_better is False


@pytest.mark.asyncio
async def test_task_metric_validation():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Create model and dataset
        await ac.post("/models", json={"name": "TimesNET", "description": "TimesNet"})
        await ac.post("/datasets", json={"name": "ETTh1", "domain": "Power", "time_series_count": 7})
        
        # Test valid combination: long_term_forecasting with MSE
        valid_res = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "long_term_forecasting",
            "metric_name": "MSE",
            "value": 0.35
        })
        assert valid_res.status_code == 201
        
        # Test invalid combination: long_term_forecasting with SMAPE (should fail)
        invalid_res_1 = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "long_term_forecasting",
            "metric_name": "SMAPE",
            "value": 0.35
        })
        assert invalid_res_1.status_code == 400
        assert "is not allowed for task" in invalid_res_1.json()["detail"]
        
        # Test invalid combination: classification with MSE (should fail)
        invalid_res_2 = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "classification",
            "metric_name": "MSE",
            "value": 0.35
        })
        assert invalid_res_2.status_code == 400
        assert "is not allowed for task" in invalid_res_2.json()["detail"]
        
        # Test invalid leaderboard lookup: classification with MSE (should fail)
        invalid_leaderboard = await ac.get(
            "/leaderboard",
            params={"task": "classification", "dataset": "ETTh1", "metric": "MSE"}
        )
        assert invalid_leaderboard.status_code == 400
        assert "is not allowed for task" in invalid_leaderboard.json()["detail"]

        # Test valid imputation combination: imputation with MSE
        valid_imp_mse = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "imputation",
            "metric_name": "MSE",
            "value": 0.12
        })
        assert valid_imp_mse.status_code == 201

        # Test valid imputation combination: imputation with MAE
        valid_imp_mae = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "imputation",
            "metric_name": "MAE",
            "value": 0.08
        })
        assert valid_imp_mae.status_code == 201

        # Test invalid imputation combination: imputation with Accuracy (should fail)
        invalid_imp_acc = await ac.post("/results", json={
            "model_name": "TimesNET",
            "dataset_name": "ETTh1",
            "task_name": "imputation",
            "metric_name": "Accuracy",
            "value": 0.95
        })
        assert invalid_imp_acc.status_code == 400
        assert "is not allowed for task" in invalid_imp_acc.json()["detail"]
