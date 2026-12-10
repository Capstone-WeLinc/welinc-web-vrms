/** Spec 0048: the fixture backed form is a development preview until task 9 wires it to the server. */
export function usesNewTicketForm(search: URLSearchParams, isDev: boolean): boolean {
  return isDev && search.get('v2') === '1';
}
