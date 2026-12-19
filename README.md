# 第 29 题 · 设计稿一键出印刷文件

在本机批量匹配设计稿和尺寸表，检查缺稿、重号和有效像素。每份设计可导出纯打印稿与标识稿，支持单页 PDF 导入。示例为江城十景系列。

在项目根目录启动本机服务。

    python -m pip install pillow pypdfium2 pypdf
    python server.py

打开 http://127.0.0.1:18229/29 ，选择“试用 10 张示例”，确认匹配 10 份后选择两版一起导出。请使用本机浏览器处理内部设计稿。

前端源码在 workshop/mobile，使用 Node 在仓库根目录运行 node workshop/mobile/build-print.mjs index.html 重新生成页面。本机 PDF 服务在 server.py。文字识别依赖与引擎见 workshop/ocr25，运行版资源为 ocr.js。
