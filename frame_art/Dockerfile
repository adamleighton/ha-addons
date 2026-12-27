ARG BUILD_FROM
FROM ${BUILD_FROM}

# Node draws the picture (resvg, WebAssembly); Python talks to the TV.
RUN apk add --no-cache nodejs python3 py3-pip \
 && pip3 install --no-cache-dir --break-system-packages samsungtvws==3.0.7

WORKDIR /app
COPY app/ /app/

# with-contenv hands the Supervisor's token to the service.
CMD [ "/usr/bin/with-contenv", "python3", "-u", "/app/service.py" ]
