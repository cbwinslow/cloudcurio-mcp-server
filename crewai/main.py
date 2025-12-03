import os
from crewai import Agent, Task, Crew, Process
from crewai_tools import FileReadTool

# Set up the tool to read the README.md file
file_read_tool = FileReadTool(file_path='README.md')

# Configure the LLM to be used by the agents
os.environ["OPENAI_API_BASE"] = os.getenv("OPENAI_API_BASE", "http://localhost:8080/v1")
os.environ["OPENAI_MODEL_NAME"] = os.getenv("OPENAI_MODEL_NAME", "mixtral-instruct")
# The API key is not needed for LocalAI, but the library requires it to be set.
os.environ["OPENAI_API_KEY"] = "not-needed"

# Create an agent that analyzes the repository's README file
repo_analyst = Agent(
    role='Repository Analyst',
    goal='Analyze the provided README.md file and identify areas for improvement.',
    backstory=(
        "You are an expert in software documentation and project presentation. "
        "Your task is to review a project's README file and provide actionable "
        "feedback to make it more clear, comprehensive, and engaging for developers."
    ),
    tools=[file_read_tool],
    allow_delegation=False,
    verbose=True
)

# Create a task for the agent to perform the analysis
analysis_task = Task(
    description=(
        "Read the README.md file of the project. Based on its content, "
        "identify weaknesses and suggest specific improvements. Focus on clarity, "
        "completeness of setup instructions, and the overall presentation of the project."
    ),
    expected_output=(
        "A bullet-point list of actionable suggestions to improve the README.md file. "
        "For each suggestion, provide a brief explanation of why it is important."
    ),
    agent=repo_analyst
)

# Assemble the crew
repo_improvement_crew = Crew(
    agents=[repo_analyst],
    tasks=[analysis_task],
    process=Process.sequential,
    verbose=2
)

if __name__ == "__main__":
    print("Starting the repository analysis crew...")
    result = repo_improvement_crew.kickoff()
    print("\n\nCrew work finished!")
    print("Result:")
    print(result)