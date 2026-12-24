import type { SiteCopy } from "./siteCopyTypes";

export const frSiteCopy: SiteCopy = {
    nav: {
      features: "Fonctionnalites",
      howItWorks: "Fonctionnement",
      faq: "FAQ",
      blog: "Blog",
      getApp: "Obtenir l app",
      language: "Langue",
      english: "Anglais",
      french: "Francais",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Reponses aux questions frequentes",
      items: [
        {
          q: "Faut-il un compte pour comparer les prix ?",
          a: "Non. Consultez les prix dans l’application sans compte. Connectez-vous pour suivre vos favoris et synchroniser votre liste de courses.",
        },
        {
          q: "A quelle frequence les prix sont-ils mis a jour ?",
          a: "Les prix suivent les promotions recueillies auprès des magasins couverts. Les mises à jour ne sont pas en temps réel. Vérifiez les dates avant vos courses.",
        },
        {
          q: "Puis-je utiliser PocketCart sur mobile et web ?",
          a: "Les fonctions de courses sont conçues pour iOS et Android. Ce site présente l’application et propose de l’aide ; la comparaison de prix sur le web n’est pas disponible actuellement.",
        },
      ],
    },
    footer: {
      tagline: "De meilleures habitudes d achat, simplifiees.",
      copyright: "© 2026 PocketCart. Tous droits reserves.",
      groups: [
        {
          title: "Produit",
          links: [
            { id: "features", label: "Fonctionnalites" },
            { id: "pricing", label: "Tarifs" },
            { id: "faq", label: "FAQ" },
            { id: "roadmap", label: "Feuille de route" },
          ],
        },
        {
          title: "Societe",
          links: [
            { id: "about", label: "A propos" },
            { id: "blog", label: "Blog" },
          ],
        },
        {
          title: "Legal",
          links: [
            { id: "privacy", label: "Confidentialite" },
            { id: "terms", label: "Conditions" },
            { id: "support", label: "Assistance" },
            { id: "delete-account", label: "Supprimer le compte" },
          ],
        },
      ],
    },
    blog: {
      back: "Retour accueil",
      backToBlog: "Retour au blog",
      readArticle: "Lire l article",
      featuredLabel: "Article a la une",
      latestLabel: "Derniers articles",
      relatedPosts: "Articles lies",
      minutesRead: "min lecture",
    },
    legal: {
      backToHome: "Retour accueil",
      englishOnly: "Cette page legale est actuellement disponible en anglais.",
      privacyTitle: "Politique de confidentialite",
      termsTitle: "Conditions d utilisation",
      lastUpdated: "Mise a jour",
    },
    mvp: {
      backToHome: "Retour accueil",
      deletePage: {
        title: "Suppression de compte",
        intro:
          "Cette page sert de ressource externe de suppression " +
          "requise pour Google Play.",
        inAppTitle: "Supprimer dans l application",
        inAppBody:
          "Dans l application iOS ou Android, ouvrez Account > Account actions > Delete Account.",
        webTitle: "Supprimer via demande web",
        webBody:
          "Si vous ne pouvez pas ouvrir l application, remplissez le formulaire ci-dessous " +
          "avec l adresse e-mail de votre compte PocketCart.",
        urlLabel: "URL de suppression",
        retainedTitle: "Donnees conservees apres suppression",
        retainedBody:
          "Le profil, la watchlist et les preferences liees au compte sont " +
          "supprimes sauf conservation requise pour securite, fraude ou loi.",
        supportTitle: "Assistance",
        supportBody:
          "Si la suppression echoue, utilisez le formulaire ci-dessus et decrivez le probleme " +
          "dans Optional details. La page d assistance fournit des instructions pour le compte.",
      },
    },
};
