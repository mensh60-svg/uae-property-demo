FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["sh","-c","export SITE_URL=${SITE_URL:-$RENDER_EXTERNAL_URL} && npm run db:migrate && if [ \"$DEMO_MODE\" != \"false\" ]; then npm run db:seed; else npm run pilot:setup; fi && npm start"]
