export function assertTestUri(
  uri: string | undefined,
  application: string | undefined,
): asserts uri is string {
  if (
    !uri ||
    uri === application ||
    (application &&
      /^mongodb(?:\+srv)?:\/\/[^/?]+\/issueflow_test(?:\?|$)/i.test(
        application,
      )) ||
    !/^mongodb(?:\+srv)?:\/\/[^/?]+\/issueflow_test(?:\?[^#]*)?$/.test(uri)
  )
    throw Error(
      "Refusing unsafe database. Configure a distinct issueflow_test URI.",
    );
}
