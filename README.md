# Blockbound Mod Market

Créer minecraft en FPV dans le navigateur avec des mods des options bien et tout. Fait que tout le monde peut publier des mods dans un store. Ajouté quelque mode de base comme un rpg style Elder Scroll et de mods dark soûls, horreur…

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://blockbound-mod-market.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c2f80cc5-7d85-466f-b83d-9055eea060e9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Déploiement sur GitHub Pages

Le workflow `.github/workflows/deploy-pages.yml` construit et publie le site sur chaque push vers `main` (ou manuellement depuis l'onglet Actions). Les pages HTML des routes sont générées pendant le build et le préfixe `/blockbound-mod-market/` est appliqué aux ressources et à la navigation.

Avant le premier déploiement :

1. Dans **Settings → Pages**, sélectionnez **GitHub Actions** comme source.
2. Dans **Settings → Secrets and variables → Actions**, ajoutez les secrets `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` du projet Supabase. Ils sont nécessaires au store de mods.

Sur téléphone ou tablette, démarrez avec **Jouer** puis utilisez le pavé ZQSD, faites glisser la moitié droite de l'écran pour regarder et utilisez les boutons d'action.
