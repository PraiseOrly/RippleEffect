# Runs anywhere that runs containers. Build-time settings (SITE_URL, SHOW_DRAFTS, NOINDEX)
# are passed as build arguments; email and CMS secrets as runtime environment variables.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG SITE_URL
ARG SHOW_DRAFTS=false
ARG NOINDEX=false
ARG CMS_GITHUB_REPO
ARG CMS_GITHUB_BRANCH=main
RUN NO_DOTENV=true npm run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NO_DOTENV=true PORT=8080
COPY --from=build /app/_site ./_site
COPY --from=build /app/server ./server
COPY --from=build /app/lib ./lib
COPY --from=build /app/src/assets/js/contact-rules.js ./src/assets/js/contact-rules.js
COPY package.json ./
EXPOSE 8080
USER node
CMD ["node", "server/index.js"]
