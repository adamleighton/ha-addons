ARG BUILD_FROM
FROM ${BUILD_FROM}

# Node draws the picture (resvg, WebAssembly); Python talks to the TV.
RUN apk add --no-cache nodejs python3 py3-pip \
 && pip3 install --no-cache-dir --break-system-packages samsungtvws==3.0.7

# The front door's live video (WebRTC) for cameras with no still picture. If these can't be
# installed, the add-on still works and just draws without the doorbell photo.
RUN CRC32C_PURE_PYTHON=1 pip3 install --no-cache-dir --break-system-packages --prefer-binary \
      aiortc==1.18.0 aiohttp pillow \
 || echo "front door live video not available on this system"

# numpy and Pillow: the art's sharpening (Real-ESRGAN, run with numpy) and the doorbell frame.
RUN pip3 install --no-cache-dir --break-system-packages --prefer-binary numpy pillow \
 || echo "art sharpening not available on this system"

WORKDIR /app
COPY app/ /app/

# with-contenv hands the Supervisor's token to the service.
CMD [ "/usr/bin/with-contenv", "python3", "-u", "/app/service.py" ]
