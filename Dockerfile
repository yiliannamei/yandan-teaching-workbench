# 燕丹学校 · 教学工作台 —— 平台部署镜像（纯 Python 标准库 + SQLite，无第三方依赖）
# 基础镜像使用平台自带 python-3.12（构建时由平台替换为内部镜像，无需外网拉取）
FROM python-3.12 AS build
WORKDIR /src
COPY server.py index.html app.css about.html faq.html icon.svg manifest.webmanifest sw.js ./
COPY css ./css
COPY js ./js
# 纯标准库项目无需编译，仅做一次语法校验，让构建阶段能拦住语法错误
RUN python -m py_compile server.py

FROM python-3.12 AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=7860 \
    BACKUP_DIR=/app/backups
# 只复制运行所需的前端静态文件与后端
COPY --from=build /src/server.py /src/index.html /src/app.css /src/about.html /src/faq.html /src/icon.svg /src/manifest.webmanifest /src/sw.js ./
COPY --from=build /src/css ./css
COPY --from=build /src/js ./js
# 持久化卷挂载点：/app/data（SQLite 与站点配置）、/app/uploads（上传附件）、/app/backups（备份）
RUN mkdir -p /app/data /app/uploads /app/backups \
 && chown -R 10001:10001 /app/data /app/uploads /app/backups
USER 10001
EXPOSE 7860
CMD ["python", "server.py"]
