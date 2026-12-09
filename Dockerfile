# Prototype L&T Express trên cloud để điện thoại mở qua https. Không có thư viện ngoài nên không cần npm install.
# Dựng và chạy thử:  docker build -t lt-express . && docker run -p 3000:3000 lt-express
FROM node:22-alpine
WORKDIR /app
COPY prototype/ ./prototype/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
EXPOSE 3000
USER node
CMD ["node", "prototype/server.js"]
