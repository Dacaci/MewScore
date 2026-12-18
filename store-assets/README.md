# Images du Play Store

`01.png` à `06.png` : les 6 captures de la fiche Play Store (1080 × 1920).

Pour les refaire après un changement d'écran :

1. Copier `shot-template.html` dans `public/_store/shot.html`.
2. Lancer l'aperçu web avec `EXPO_PUBLIC_DESIGN_PREVIEW=1` (port 8081).
3. Pour chaque n de 1 à 6 :
   `chrome --headless=new --force-device-scale-factor=2 --window-size=540,960 --virtual-time-budget=30000 --screenshot=0n.png "http://localhost:8081/_store/shot.html?n=n"`
4. Supprimer `public/_store` (il ne doit pas partir dans l'app).
