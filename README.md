# Master MCP Server: An All-in-One AI Development Environment

This project provides a comprehensive, Docker-based AI development environment that consolidates several powerful open-source tools into a single, easy-to-manage setup. It's designed to be a "master mcp server," giving you everything you need to build, test, and monitor AI applications locally.

## Architecture Overview

The server is composed of the following services, orchestrated by Docker Compose:

- **LocalAI**: Acts as a local, OpenAI-compatible API for serving a wide range of open-source language models. It comes pre-configured to download and serve free models from OpenRouter, as well as a powerful code-generation model to serve as a local "Copilot."
- **CrewAI**: A framework for orchestrating autonomous AI agents. This service is set up to use the models served by LocalAI, allowing you to create and deploy AI crews to automate tasks. A sample crew is included to analyze and suggest improvements to this repository.
- **Qdrant**: A high-performance vector database for building RAG (Retrieval-Augmented Generation) applications and other AI-powered search solutions.
- **Langfuse**: An open-source observability platform for LLM applications. It allows you to trace, debug, and analyze the performance of your models and agents, giving you deep insights into their behavior.

### Text-Based Architecture Diagram

```
+-----------------------------------------------------------------+
|                        Master MCP Server                        |
|-----------------------------------------------------------------|
|                                                                 |
|   +-----------------+      +-----------------+      +---------+ |
|   |      User       |<---->|     CrewAI      |<---->| LocalAI | |
|   | (Developer)     |      | (AI Agents)     |      | (LLMs)  | |
|   +-----------------+      +-------+---------+      +----+----+ |
|                                    |                     ^      |
|                                    v                     |      |
|   +-----------------+      +-------+---------+      +----+----+ |
|   |    Langfuse     |<---->|      Qdrant     |      |  Models | |
|   | (Observability) |      | (Vector DB)     |      | (GGUF)  | |
|   +-----------------+      +-----------------+      +---------+ |
|                                                                 |
+-----------------------------------------------------------------+
```

## Getting Started

Follow these steps to get the Master MCP Server up and running on your local machine.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/) installed.

### 1. Clone the Repository

```bash
git clone <repository-url>
cd <repository-directory>
```

### 2. Configure Environment Variables

Create a `.env` file by copying the provided example file:

```bash
cp .env.example .env
```

Review the `.env` file and change the secret keys for `NEXTAUTH_SECRET` and `SALT_SECRET` for a more secure setup. The other default values are configured to work with the Docker Compose setup.

### 3. Launch the Server

Build and run all the services in detached mode using Docker Compose:

```bash
docker-compose up -d --build
```

This command will download the necessary Docker images, build the custom `crewai` service, and start all the containers. The initial startup may take some time as LocalAI downloads the language models.

### 4. Access the Services

Once all the services are running, you can access them as follows:

- **Langfuse UI**: Open your web browser and navigate to `http://localhost:3000`. You can use the Langfuse interface to monitor the traces from your CrewAI agents and other LLM applications.
- **LocalAI API**: The LocalAI service exposes an OpenAI-compatible API at `http://localhost:8080/v1`. You can use this endpoint to interact with the locally served models.
- **Qdrant Dashboard**: The Qdrant web UI is available at `http://localhost:6333/dashboard`.
- **Run the CrewAI Example**: To see the sample CrewAI in action, you can run it with the following command:

  ```bash
  docker-compose exec crewai python crewai/main.py
  ```

  This will trigger the repository analysis crew, and you will see the output in your terminal. The traces for this run will also be available in the Langfuse UI.

## Next Steps

With the Master MCP Server running, you can now:
- **Develop your own AI agents** using CrewAI and the local models.
- **Build RAG applications** by leveraging Qdrant to store and query vector embeddings.
- **Monitor and debug** your AI applications with Langfuse.
- **Experiment with different models** by adding new model configuration files to the `models` directory.