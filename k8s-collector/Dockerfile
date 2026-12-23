FROM golang:1.23-alpine AS build
WORKDIR /src
COPY go.mod ./
COPY main.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/dcc-k8s-collector .

FROM alpine:3.21
RUN apk add --no-cache ca-certificates && addgroup -S -g 10001 dcc && adduser -S -D -H -u 10001 -G dcc dcc
COPY --from=build /out/dcc-k8s-collector /usr/local/bin/dcc-k8s-collector
USER 10001:10001
EXPOSE 8081
ENTRYPOINT ["/usr/local/bin/dcc-k8s-collector"]
