SHELL := /bin/bash

APP_NAME := myapp
DOMAIN := million.beally.space
EMAIL := laimer4@proton.me

SERVER := german

REMOTE_APP_DIR := million
IMAGE_NAME := $(APP_NAME)-server
IMAGE_TAG := latest
IMAGE_REF := $(IMAGE_NAME):$(IMAGE_TAG)

LOCAL_BUILD_DIR := .deploy
IMAGE_ARCHIVE := $(LOCAL_BUILD_DIR)/$(IMAGE_NAME)-$(IMAGE_TAG).tar.gz

SSH := ssh ${SERVER}
RSYNC := scp -r

.PHONY: build build-client build-server-image package upload remote-load up init-letsencrypt switch-https deploy clean

build-client:
	cd client && npm ci && npm run build

build-server-image:
	docker build -f server/Dockerfile --target runner -t $(IMAGE_REF) .

build: build-client build-server-image

package: build
	mkdir -p $(LOCAL_BUILD_DIR)
	rm -rf $(LOCAL_BUILD_DIR)/client-dist $(LOCAL_BUILD_DIR)/deploy
	mkdir -p $(LOCAL_BUILD_DIR)/client-dist $(LOCAL_BUILD_DIR)/deploy/nginx
	cp -r client/dist/* $(LOCAL_BUILD_DIR)/client-dist/
	cp docker-compose.yaml $(LOCAL_BUILD_DIR)/
	cp deploy/nginx/app.conf $(LOCAL_BUILD_DIR)/deploy/nginx/
	cp deploy/nginx/app-http.conf $(LOCAL_BUILD_DIR)/deploy/nginx/
	docker save $(IMAGE_REF) | ssh ${SERVER} "docker load"
	@if [ -f .env ]; then cp .env $(LOCAL_BUILD_DIR)/.env; fi

upload: package
	$(SSH) "mkdir -p $(REMOTE_APP_DIR)/deploy/nginx $(REMOTE_APP_DIR)/client-dist $(REMOTE_APP_DIR)/certbot/www $(REMOTE_APP_DIR)/certbot/conf"
	$(RSYNC) $(LOCAL_BUILD_DIR)/ $(SERVER):~/$(REMOTE_APP_DIR)/

up: upload 
	$(SSH) '\
		set -e; \
		cd $(REMOTE_APP_DIR); \
		cp deploy/nginx/app-http.conf deploy/nginx/active.conf; \
		docker compose -f docker-compose.yaml up -d; \
	'

init-letsencrypt: up
	$(SSH) '\
		set -e; \
		cd $(REMOTE_APP_DIR); \
		docker compose -f docker-compose.yaml run --rm certbot certonly \
		  --webroot -w /var/www/certbot \
		  -d $(DOMAIN) -d www.$(DOMAIN) \
		  --email $(EMAIL) \
		  --agree-tos \
		  --no-eff-email; \
	'

switch-https:
	$(SSH) '\
		set -e; \
		cd $(REMOTE_APP_DIR); \
		cp deploy/nginx/app.conf deploy/nginx/active.conf; \
		docker compose -f docker-compose.yaml restart nginx; \
	'

deploy: upload remote-load
	$(SSH) '\
		set -e; \
		cd $(REMOTE_APP_DIR); \
		if [ -f certbot/conf/live/$(DOMAIN)/fullchain.pem ]; then \
			cp deploy/nginx/app.conf deploy/nginx/active.conf; \
		else \
			cp deploy/nginx/app-http.conf deploy/nginx/active.conf; \
		fi; \
		docker compose -f docker-compose.yaml up -d --remove-orphans; \
	'

clean:
	rm -rf $(LOCAL_BUILD_DIR)
