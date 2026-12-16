"""Apply narrow AGP 9 compatibility fix to upstream WebView 1.1.3.

Run after flutter pub get. Does not alter Dart/plugin behavior. Remove when
upstream stable plugin stops referencing removed default ProGuard config.
"""
import json
from pathlib import Path
from urllib.parse import urljoin, urlparse
from urllib.request import url2pathname

root = Path(__file__).resolve().parents[1]
config = root / '.dart_tool/package_config.json'
packages = json.loads(config.read_text(encoding='utf-8'))['packages']
package = next(p for p in packages if p['name'] == 'flutter_inappwebview_android')
uri = urljoin(config.as_uri(), package['rootUri'])
build = Path(url2pathname(urlparse(uri).path)) / 'android/build.gradle'
source = build.read_text(encoding='utf-8')
old = "getDefaultProguardFile('proguard-android.txt')"
new = "getDefaultProguardFile('proguard-android-optimize.txt')"
if old in source:
    build.write_text(source.replace(old, new), encoding='utf-8')
    print('Applied upstream WebView ProGuard compatibility fix')
elif new in source:
    print('WebView ProGuard configuration already compatible')
else:
    raise RuntimeError('Unexpected WebView build configuration; review compatibility fix')
