# syntax=docker/dockerfile:1

# ---- Bước build: Vite đóng gói React + toàn bộ bài học Markdown (data/) thành file tĩnh ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Kiểm tra cú pháp bài học trước khi build: sai định dạng thì dừng luôn
RUN npm test && npm run build

# ---- Bước chạy: nginx phục vụ thư mục dist (không cần backend, không cần biến môi trường) ----
FROM nginx:1.28-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# _headers chỉ dành cho Cloudflare Pages; với nginx header được khai báo trong nginx.conf
RUN rm -f /usr/share/nginx/html/_headers

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
