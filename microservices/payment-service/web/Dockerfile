FROM node:22-alpine AS build
WORKDIR /web
COPY package*.json .
RUN npm ci
COPY . .
ARG VITE_API_URL=http://localhost:8000
RUN npm run build

FROM nginx:alpine
COPY --from=build /web/dist /usr/share/nginx/html
