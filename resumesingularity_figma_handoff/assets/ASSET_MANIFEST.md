# Figma assets — временные URL

Эти URL получены напрямую из Figma MCP 03.12.2026 и могут истечь. OpenCode должен скачать их сразу, сохранить локально и не использовать URL как runtime src.

```powershell
New-Item -ItemType Directory -Force public/assets/figma-my-requests | Out-Null
curl.exe -fL 'https://www.figma.com/api/mcp/asset/12e5a988-9b25-4bad-9779-4a5f9a046329.png' -o 'public/assets/figma-my-requests/frame-export.png'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/413e5f97-d0f9-479f-8b0c-24551631b3e4' -o 'public/assets/figma-my-requests/raw-image-1.png'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/383166fe-e368-4fef-945b-0b4e1ab9380b' -o 'public/assets/figma-my-requests/raw-image-2.png'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/5cc23bac-3aa3-42af-a12f-e8e4ebda3bd1.svg' -o 'public/assets/figma-my-requests/icon-create.svg'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/bcb26f07-b4e1-4d99-8c45-ba479c1956af.svg' -o 'public/assets/figma-my-requests/icon-sort.svg'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/1fc1f97d-9196-462e-b877-bd8863cd1472.svg' -o 'public/assets/figma-my-requests/icon-sort-arrows.svg'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/f71b307d-870c-4a4b-81e7-d7613d8292fc.svg' -o 'public/assets/figma-my-requests/icon-inbox.svg'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/ba1f9e3d-2b57-4995-9c83-c0818fa1932c.svg' -o 'public/assets/figma-my-requests/icon-extra-1.svg'
curl.exe -fL 'https://www.figma.com/api/mcp/asset/cb912504-0d13-4346-83fb-a10ad8f2fe6f.svg' -o 'public/assets/figma-my-requests/icon-extra-2.svg'
```

Если URL уже истёк, повторно запросить экспорт у Figma MCP через подключённый аккаунт; не заменять эти ресурсы случайными картинками.
