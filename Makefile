SHELL := /usr/bin/env bash

.PHONY: up up-gpu down logs rebuild nuke smoke cuda info

up:
	./scripts/first-run.sh
