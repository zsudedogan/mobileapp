// Adım 1 kurulum betiği: şablonu Expo Router + "@/" yol takma adı için yapılandırır.
const fs = require('fs');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n');

const pkg = read('package.json');
pkg.main = 'expo-router/entry';
write('package.json', pkg);

const app = read('app.json');
app.expo.scheme = 'fashionapp';
app.expo.userInterfaceStyle = 'light';
app.expo.plugins = Array.from(new Set([...(app.expo.plugins || []), 'expo-router']));
write('app.json', app);

const ts = read('tsconfig.json');
ts.compilerOptions = { ...(ts.compilerOptions || {}), strict: true, baseUrl: '.', paths: { '@/*': ['./src/*'] } };
write('tsconfig.json', ts);

for (const f of ['App.tsx', 'index.ts', 'index.js']) {
  if (fs.existsSync(f)) fs.unlinkSync(f);
}
console.log('Tamam: package.json, app.json, tsconfig.json güncellendi; eski giriş dosyaları silindi.');
