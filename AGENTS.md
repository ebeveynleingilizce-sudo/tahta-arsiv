# Tahta Arşiv — Proje Kuralları

1. **Üretim Konumu:** Sınıf materyalleri ve HTML oyunları `dosyalar/<sinif>-sinif/` klasörüne kaydedilir (ör. `dosyalar/12-sinif/`).
2. **İndeks Güncelleme:** Yeni dosya eklendiğinde veya değiştirildiğinde `C:/Python314/python.exe scripts/generate_index.py` çalıştırılarak `files.json` güncellenir.
3. **Otomatik GitHub Gönderimi:** Her materyal/kod üretimi veya düzenlemesi tamamlandığında kullanıcıya tekrar sormadan şu adımlar otomatik uygulanır:
   - `git pull --rebase -X theirs --autostash`
   - `git add <ilgili dosyalar>` (veya yeni materyaller + `files.json`)
   - `git commit -m "<açıklayıcı mesaj>"`
   - `git push`
