FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .

RUN mkdir -p /app/photos

EXPOSE 8080 9229

CMD ["node", "src/index.js", "-h", "0.0.0.0", "-p", "8080", "-d", "./photos"]