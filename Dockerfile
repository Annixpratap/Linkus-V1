# Prisma selects its engine by the OpenSSL it finds, so both stages need it.
FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
RUN npm install --global pnpm@10.32.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# The publishable key is public and is compiled into the browser bundle.
# Secrets are read at runtime only: never add one as a build argument.
ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY NEXT_TELEMETRY_DISABLED=1
# The build never connects; Prisma only needs a well-formed address.
RUN DATABASE_URL=postgresql://build@127.0.0.1:5432/build pnpm build && rm -rf .next/cache
RUN CI=true pnpm prune --prod \
  && DATABASE_URL=postgresql://build@127.0.0.1:5432/build pnpm exec prisma generate

FROM base
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 RESUME_STORAGE_DIR=/data/resumes PORT=3000
COPY --from=build /app ./
RUN chmod +x scripts/start-container.sh
EXPOSE 3000
# Keep 0.0.0.0: Next.js rewrites a loopback address and sign-in then fails
# behind an HTTPS proxy.
ENTRYPOINT ["/app/scripts/start-container.sh"]
CMD ["sh", "-c", "exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p $PORT"]
