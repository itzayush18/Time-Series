import pytest
from httpx import ASGITransport, AsyncClient
from app.main import app


@pytest.mark.asyncio
async def test_result_upsert_preserves_run_mask_and_lookback_dimensions(admin_headers):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", headers=admin_headers) as client:
        assert (await client.post("/models", json={"name": "TimesNet"})).status_code == 201
        assert (await client.post("/datasets", json={"name": "ETTh1", "domain": "Energy"})).status_code == 201
        base = {"model_name": "TimesNet", "dataset_name": "ETTh1", "task_name": "imputation",
                "metric_name": "MSE", "value": .25, "mask_rate": .125, "lookback_window": 96,
                "run_id": "a" * 64, "provenance": {"protocol": "tsl-scripts-v1"}}
        first = await client.post("/results", json=base)
        assert first.status_code == 201
        assert first.json()["mask_rate"] == .125
        assert first.json()["prediction_horizon"] is None
        response = await client.post("/results", json={**base, "value": .2})
        assert response.json()["id"] == first.json()["id"]
        for changed in ({"mask_rate": .25}, {"lookback_window": 512}, {"run_id": "b" * 64}):
            response = await client.post("/results", json={**base, **changed})
            assert response.status_code == 201
            assert response.json()["id"] != first.json()["id"]
        rows = (await client.get("/results")).json()
        assert len(rows) == 4
