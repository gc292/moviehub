FROM node:24-alpine
WORKDIR /app
RUN apk upgrade --no-cache
COPY package*.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
       /opt/yarn-v* /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY src ./src
EXPOSE 8080
CMD ["node", "src/index.js"]
