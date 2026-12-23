import feedImage from "@/assets/app-feed.jpg";
import recipeImage from "@/assets/app-recipe.jpg";
import recreateImage from "@/assets/app-recreate.jpg";
import resultImage from "@/assets/app-result.jpg";
import { homeCopy } from "@/content/home";

const images = {
  feed: feedImage,
  recipe: recipeImage,
  recreate: recreateImage,
  result: resultImage,
};

/** Real screens of the app. On a phone they scroll sideways, one at a time. */
export function AppScreens() {
  return (
    <ul
      // The list scrolls, so the keyboard has to be able to reach it.
      tabIndex={0}
      aria-label={homeCopy.appScreens.label}
      className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0 lg:gap-12"
    >
      {homeCopy.appScreens.screens.map((screen) => (
        <li key={screen.id} className="w-[72vw] max-w-80 shrink-0 snap-center md:mx-auto md:w-full">
          <img
            src={images[screen.id]}
            alt={screen.alt}
            width={720}
            height={1565}
            loading="lazy"
            decoding="async"
            className="w-full rounded-[2.25rem] border-[6px] border-foreground bg-foreground"
          />
          <p className="mt-5 text-center font-display text-lg font-bold">{screen.caption}</p>
        </li>
      ))}
    </ul>
  );
}
