## Multi-stage Dockerfile: build Angular app and serve with nginx

FROM node:20-alpine AS build
WORKDIR /app

# Copy the frontend folder and install dependencies
COPY frontend/package*.json ./frontend/
COPY frontend/angular.json ./frontend/
COPY frontend/tsconfig*.json ./frontend/
COPY frontend/src ./frontend/src
COPY frontend/public ./frontend/public

WORKDIR /app/frontend
RUN npm ci --silent
RUN npm run build -- --configuration production

FROM nginx:alpine AS runtime
# Copiar solo los archivos generados por Angular (browser build)
COPY --from=build /app/frontend/dist/frontend/browser /usr/share/nginx/html

# Expose container port 80 (map to host 8088 in compose)
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]