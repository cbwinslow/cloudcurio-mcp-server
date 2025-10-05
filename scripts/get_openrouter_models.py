import os
import requests
import yaml

OPENROUTER_API_URL = "https://openrouter.ai/api/v1/models"
MODELS_DIR = "/models"

def get_free_models():
    """Fetches the list of models from OpenRouter and filters for free ones."""
    try:
        response = requests.get(OPENROUTER_API_URL)
        response.raise_for_status()
        models = response.json().get("data", [])

        free_models = [
            model for model in models
            if model.get("pricing", {}).get("prompt") == "0"
            and model.get("pricing", {}).get("completion") == "0"
        ]
        return free_models
    except requests.exceptions.RequestException as e:
        print(f"Error fetching models from OpenRouter: {e}")
        return []

def create_model_config(model):
    """Creates a LocalAI configuration file for a given model."""
    model_id = model.get("id")
    if not model_id:
        return

    config = {
        "name": model_id,
        "backend": "openrouter",
        "parameters": {
            "model": model_id,
        },
    }

    config_path = os.path.join(MODELS_DIR, f"{model_id.replace('/', '_')}.yaml")
    try:
        with open(config_path, "w") as f:
            yaml.dump(config, f)
        print(f"Successfully created config for model: {model_id}")
    except IOError as e:
        print(f"Error writing config file for model {model_id}: {e}")

if __name__ == "__main__":
    if not os.path.exists(MODELS_DIR):
        os.makedirs(MODELS_DIR)

    free_models = get_free_models()
    if free_models:
        print(f"Found {len(free_models)} free models on OpenRouter.")
        for model in free_models:
            create_model_config(model)
    else:
        print("No free models found or error fetching models.")