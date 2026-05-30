import { Redirect } from "expo-router";

/** Legacy URL — rest day meals are edited on /nutrition-plans. */
export default function RestDayMealsRedirect() {
  return <Redirect href={{ pathname: "/nutrition-plans", params: { plan: "rest" } }} />;
}
