ARG NODE=git.tmns.me/tomansru/mirror/node:26.15.1-alpine3.25
ARG SWS=git.tmns.me/tomansru/mirror/sws:3.0.0-beta.6-alpine

FROM ${NODE} AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm test && npm run build

FROM ${SWS}
COPY --from=build /app/dist /public
COPY sws.toml /etc/sws.toml
CMD ["static-web-server", "--config-file", "/etc/sws.toml"]
