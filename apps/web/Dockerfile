# Imagen de la web (Next.js). Se construye desde la raíz del repositorio:
#   docker build -f apps/web/Dockerfile -t cva-web .

FROM node:22-bookworm-slim AS base
RUN npm install -g pnpm@10.28.0
WORKDIR /app
# Primero solo los package.json: así Docker reutiliza la instalación mientras
# no cambien las dependencias.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# ---------- Etapa 1: compilar ----------
FROM base AS build
RUN pnpm install --frozen-lockfile --filter "@cva/web..."
COPY packages/shared packages/shared
COPY apps/web apps/web
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_AUTH_MODE=dev
# Dominio público de los archivos (R2). Obligatorio si la API no es local.
ARG NEXT_PUBLIC_FILES_URL=
# URL de la API dentro de la red de Docker, si es distinta de la pública.
ARG API_URL=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_AUTH_MODE=$NEXT_PUBLIC_AUTH_MODE
ENV NEXT_PUBLIC_FILES_URL=$NEXT_PUBLIC_FILES_URL
ENV API_URL=$API_URL
RUN pnpm --filter @cva/shared build \
 && pnpm --filter @cva/web build

# ---------- Etapa 2: imagen final, solo con lo necesario para correr ----------
FROM base AS runner
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
# next.config.ts se vuelve a leer al arrancar: necesita los mismos valores que al compilar.
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ARG NEXT_PUBLIC_AUTH_MODE=dev
ARG NEXT_PUBLIC_FILES_URL=
ARG API_URL=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_AUTH_MODE=$NEXT_PUBLIC_AUTH_MODE
ENV NEXT_PUBLIC_FILES_URL=$NEXT_PUBLIC_FILES_URL
ENV API_URL=$API_URL
RUN pnpm install --frozen-lockfile --prod --filter "@cva/web..."
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/web/.next apps/web/.next
COPY --from=build /app/apps/web/public apps/web/public
COPY --from=build /app/apps/web/next.config.ts apps/web/next.config.ts
# Lo importa next.config.ts.
COPY --from=build /app/apps/web/src/shared/config/images.ts apps/web/src/shared/config/images.ts
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
