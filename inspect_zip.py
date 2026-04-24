import zipfile
from pathlib import Path

path = Path('data/teleqna/TeleQnA.zip')
print('exists', path.exists())
with zipfile.ZipFile(path, 'r') as z:
    print('names:', z.namelist()[:20])
    for info in z.infolist()[:10]:
        print(info.filename, info.compress_type, info.file_size, info.compress_size)
