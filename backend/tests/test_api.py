import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app


@pytest.mark.parametrize("kind,filename,content", [
    ("datasets", "series.csv", b"date,value\n2026-01-01,1\n"),
    ("models", "model.py", b"class ForecastModel:\n    pass\n"),
])
async def test_upload_review_and_download_with_lazy_storage_dirs(admin_headers, monkeypatch, tmp_path, kind, filename, content):
    from app.services import file_service

    root = tmp_path / "uploads"
    monkeypatch.setattr(file_service, "UPLOAD_BASE_DIR", root)
    monkeypatch.setattr(file_service, "DATASET_TEMP_DIR", root / "datasets" / "temp")
    monkeypatch.setattr(file_service, "MODEL_TEMP_DIR", root / "models" / "temp")
    monkeypatch.setattr(file_service, "PUBLISHED_UPLOAD_DIR", root / "published")
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as client:
        uploaded = await client.post(f"/{kind}/upload-file", files={"file": (f"nested/{filename}", content)})
        assert uploaded.status_code == 201, uploaded.text
        stored = uploaded.json()
        assert stored["original_filename"] == filename
        temporary = root / kind / "temp" / stored["uuid"] / filename
        assert temporary.read_bytes() == content
        assert {path.name for path in root.iterdir()} == {kind}

        payload = {"name": f"Submitted-{kind}", "file_uuid": stored["uuid"]}
        if kind == "datasets":
            payload["domain"] = "Test"
        submitted = await client.post(f"/{kind}/submit", json=payload)
        assert submitted.status_code == 201, submitted.text
        reviewed = await client.post(f"/admin/{kind}/submissions/{submitted.json()['uuid']}/review", json={"status": "approved"})
        assert reviewed.status_code == 200, reviewed.text
        assert reviewed.json()["is_published"] is True
        assert (root / "published" / stored["uuid"] / filename).read_bytes() == content
        assert not temporary.exists()
        downloaded = await client.get(f"/files/download/{stored['uuid']}")
        assert downloaded.status_code == 200 and downloaded.content == content


@pytest.mark.asyncio
async def test_health():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}

@pytest.mark.asyncio
async def test_tasks_list():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        response = await ac.get("/tasks")
    assert response.status_code == 200
    tasks = response.json()
    assert len(tasks) == 5
    task_names = [t["name"] for t in tasks]
    assert "long_term_forecasting" in task_names
    assert "classification" in task_names

@pytest.mark.asyncio
async def test_models_flow(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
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
async def test_datasets_flow(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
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
async def test_results_and_leaderboard(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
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
async def test_overall_leaderboard_averages_every_configured_metric(admin_headers):
    """/leaderboard/overall must report *all* of a task's metrics, each averaged
    across datasets, in task_metrics order — while scores[] tracks the ranking
    metric alone. This is the aggregation the /leaderboard page renders."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
        await ac.post("/models", json={"name": "TimesNET"})
        await ac.post("/datasets", json={"name": "ETTh1", "domain": "Power", "time_series_count": 7})
        await ac.post("/datasets", json={"name": "ETTh2", "domain": "Power", "time_series_count": 7})

        # MSE averages to 0.35, MAE to 0.25 — distinct, so a mix-up is visible.
        for dataset, mse, mae in (("ETTh1", 0.30, 0.20), ("ETTh2", 0.40, 0.30)):
            for metric, value in (("MSE", mse), ("MAE", mae)):
                posted = await ac.post("/results", json={
                    "model_name": "TimesNET",
                    "dataset_name": dataset,
                    "task_name": "long_term_forecasting",
                    "metric_name": metric,
                    "value": value,
                })
                assert posted.status_code == 201

        res = await ac.get("/leaderboard/overall")
        assert res.status_code == 200
        entry = next(e for e in res.json() if e["model_name"] == "TimesNET")

        by_metric = entry["metric_scores"]["long_term_forecasting"]
        assert by_metric == {"MSE": 0.35, "MAE": 0.25}
        # Ranking metric first, then the rest in configured sort order.
        assert list(by_metric) == ["MSE", "MAE"]
        # scores[] is the ranking metric only, not an average of the two.
        assert entry["scores"]["long_term_forecasting"] == 0.35
        # MSE is lower-is-better, so the composite is (1 - 0.35) * 100.
        assert entry["overall_score"] == 65.0
        assert entry["supported_tasks"] == ["long_term_forecasting"]


@pytest.mark.asyncio
async def test_invalid_lookups(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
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


@pytest.mark.asyncio
async def test_mase_and_owa_metric_direction():
    # MASE and OWA should be in Metric
    from app.models.models import Metric
    mase = await Metric.filter(name="MASE").first()
    owa = await Metric.filter(name="OWA").first()
    assert mase is not None
    assert owa is not None
    assert mase.higher_is_better is False
    assert owa.higher_is_better is False


@pytest.mark.asyncio
async def test_task_metric_validation(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as ac:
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


@pytest.mark.asyncio
async def test_model_submission_edit_and_delete_request_flow(admin_headers):
    from app.auth import create_access_token, hash_password
    from app.models.models import User, Model, ModelSubmissionAuditLog

    # Create a regular user
    user = await User.create(
        username="model-author",
        password_hash=hash_password("password123"),
        role="user",
        is_active=True,
    )
    user_token = create_access_token(data={"sub": user.username, "role": user.role})
    user_headers = {"Authorization": f"Bearer {user_token}"}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. User submits a model proposal
        sub_res = await ac.post("/models/submit", json={
            "name": "PatchTST",
            "description": "Initial description",
            "paper_title": "A Time Series is Worth 64 Words",
            "publication_year": 2023,
            "supported_tasks": ["long_term_forecasting"],
        }, headers=user_headers)
        assert sub_res.status_code == 201
        sub_data = sub_res.json()
        sub_uuid = sub_data["uuid"]
        assert sub_data["approval_status"] == "pending"
        assert sub_data["name"] == "PatchTST"

        # 2. Admin approves the proposal
        rev_res = await ac.post(f"/admin/models/submissions/{sub_uuid}/review", json={
            "status": "approved",
            "admin_notes": "Approved for inclusion",
        }, headers=admin_headers)
        assert rev_res.status_code == 200
        assert rev_res.json()["approval_status"] == "approved"
        assert rev_res.json()["is_published"] is True

        # Model should now exist in the models catalog
        model_row = await Model.get_or_none(name="PatchTST")
        assert model_row is not None
        assert model_row.description == "Initial description"

        # 3. User edits the approved model
        edit_res = await ac.put(f"/models/submissions/{sub_uuid}", json={
            "name": "PatchTST",
            "description": "Updated revolutionary transformer description",
            "paper_title": "A Time Series is Worth 64 Words (Updated)",
            "publication_year": 2023,
            "paper_url": "https://arxiv.org/abs/2211.14730",
            "supported_tasks": ["long_term_forecasting", "short_term_forecasting"],
        }, headers=user_headers)
        assert edit_res.status_code == 200
        edited_data = edit_res.json()
        # Status resets to pending for admin re-review
        assert edited_data["approval_status"] == "pending"
        assert edited_data["description"] == "Updated revolutionary transformer description"

        # 4. Admin re-approves the updated model
        reapprove_res = await ac.post(f"/admin/models/submissions/{sub_uuid}/review", json={
            "status": "approved",
            "admin_notes": "Changes accepted",
        }, headers=admin_headers)
        assert reapprove_res.status_code == 200
        assert reapprove_res.json()["approval_status"] == "approved"

        # Model table row is synchronized with edits
        await model_row.refresh_from_db()
        assert model_row.description == "Updated revolutionary transformer description"
        assert model_row.paper_url == "https://arxiv.org/abs/2211.14730"

        # 5. User requests deletion of the model
        del_req_res = await ac.post(f"/models/submissions/{sub_uuid}/request-deletion", json={
            "reason": "Deprecating old benchmark version",
        }, headers=user_headers)
        assert del_req_res.status_code == 200
        assert del_req_res.json()["approval_status"] == "deletion_requested"

        # 6. User cancels deletion
        cancel_del_res = await ac.post(f"/models/submissions/{sub_uuid}/cancel-deletion", headers=user_headers)
        assert cancel_del_res.status_code == 200
        assert cancel_del_res.json()["approval_status"] == "approved"

        # 7. User re-raises deletion request
        await ac.post(f"/models/submissions/{sub_uuid}/request-deletion", json={
            "reason": "Confirming deprecation",
        }, headers=user_headers)

        # 8. Admin rejects deletion first
        rej_del_res = await ac.post(f"/admin/models/submissions/{sub_uuid}/review", json={
            "status": "deletion_rejected",
            "admin_notes": "We want to keep this model on the leaderboard",
        }, headers=admin_headers)
        assert rej_del_res.status_code == 200
        assert rej_del_res.json()["approval_status"] == "approved"
        assert await Model.filter(name="PatchTST").exists()

        # 9. User requests deletion again and admin approves deletion
        await ac.post(f"/models/submissions/{sub_uuid}/request-deletion", json={
            "reason": "Final deprecation request",
        }, headers=user_headers)

        app_del_res = await ac.post(f"/admin/models/submissions/{sub_uuid}/review", json={
            "status": "deletion_approved",
            "admin_notes": "Model removed per author request",
        }, headers=admin_headers)
        assert app_del_res.status_code == 200
        assert app_del_res.json()["approval_status"] == "rejected"
        assert app_del_res.json()["is_published"] is False

        # Model should no longer exist in models catalog
        assert not await Model.filter(name="PatchTST").exists()

