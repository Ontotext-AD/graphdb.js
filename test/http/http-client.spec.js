const axios = require('axios');
const HttpClient = require('http/http-client');
const HttpRequestBuilder = require('http/http-request-builder');

jest.mock('axios');

const X_REQUEST_ID_HEADER = 'x-request-id';

/*
 * Tests the wrapping of axios in HttpClient and how it delegates requests.
 */
describe('HttpClient', () => {

  let axiosMock;
  let httpClient;
  let requestBuilder;

  beforeEach(() => {
    axios.mockReset();

    // Stub axios.create to return a mock of axios
    axiosMock = jest.genMockFromModule('axios');
    axios.create.mockImplementation((defaults) => {
      axiosMock.defaults = defaults;
      return axiosMock;
    });

    // Stub methods to return promises
    axiosMock.request.mockResolvedValue();

    requestBuilder = HttpRequestBuilder.httpGet('/api/resources')
      .setParams({
        'param-1': 'value-1'
      }).setHeaders({
        'Accept': 'application/json'
      });

    httpClient = new HttpClient('/base/url')
      .setDefaultReadTimeout(1000)
      .setDefaultWriteTimeout(2000);
  });

  test('should initialize the client with the supplied options', () => {
    expect(httpClient).not.toBeNull();
    expect(httpClient.axios).not.toBeNull();
    expect(axios.create).toHaveBeenCalledTimes(1);
    expect(axios.create).toHaveBeenCalledWith({
      baseURL: '/base/url',
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      paramsSerializer: expect.any(Function)
    });
    expect(httpClient.readTimeout).toEqual(1000);
    expect(httpClient.writeTimeout).toEqual(2000);
  });

  test('should initialize the client with default timeout options', () => {
    httpClient = new HttpClient('/base/url');
    expect(httpClient.readTimeout).toEqual(0);
    expect(httpClient.writeTimeout).toEqual(0);
  });

  test('should allow to set default request headers', () => {
    const headers = {'Accept': 'application/json'};
    httpClient.setDefaultHeaders(headers);
    expect(axiosMock.defaults.headers).toEqual(headers);
  });

  test('should merge multiple calls to setDefaultHeaders', () => {
    httpClient.setDefaultHeaders({'Accept': 'application/json'});
    httpClient.setDefaultHeaders({'Content-Type': 'application/json'});
    httpClient.setDefaultHeaders({'Authorization': 'Bearer token'});

    expect(axiosMock.defaults.headers).toEqual({
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': 'Bearer token'
    });
  });

  test('should allow overwriting default headers in subsequent calls', () => {
    httpClient.setDefaultHeaders({'Accept': 'application/json'});
    httpClient.setDefaultHeaders({'Accept': 'text/plain'});

    expect(axiosMock.defaults.headers).toEqual({
      'Accept': 'text/plain'
    });
  });

  test('setDefaultHeaders should return the client for method chaining', () => {
    const result = httpClient.setDefaultHeaders({'Accept': 'application/json'});
    expect(result).toBe(httpClient);
  });

  test('should properly serialize query parameters', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({
      'param-1': 'a',
      'param-2': ['b', 'c', 'd', 'null', undefined],
      'param-3': undefined,
      'param-4': null
    })).toEqual('param-1=a&param-2=b&param-2=c&param-2=d&param-2=null');
  });

  test('should percent-encode query parameters as RFC 3986 does', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({
      'a b': 'x y',
      'plus': 'a+b',
      'amp': 'a&b=c',
      'special': `!'()*~`,
      'unicode': 'é/?#'
    })).toEqual(
        'a%20b=x%20y&plus=a%2Bb&amp=a%26b%3Dc' +
        '&special=%21%27%28%29%2A~&unicode=%C3%A9%2F%3F%23');
  });

  test('should serialize numbers and booleans and skip empty arrays', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({
      'count': 0,
      'flag': false,
      'empty': [],
      'list': [1, null, 2]
    })).toEqual('count=0&flag=false&list=1&list=2');
  });

  test('should serialize no parameters to an empty string', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({})).toEqual('');
    expect(paramsSerializer(undefined)).toEqual('');
  });

  test('should serialize nested objects in bracket notation', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({filter: {type: 'x'}})).toEqual('filter%5Btype%5D=x');
    expect(paramsSerializer({a: {b: {c: 'd'}}})).toEqual('a%5Bb%5D%5Bc%5D=d');
  });

  test('should skip null and undefined values inside nested objects', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({f: {a: null, b: undefined, c: 'x', d: {}, e: []}}))
        .toEqual('f%5Bc%5D=x');
  });

  test('should serialize objects inside arrays with the same key', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({f: [{type: 'x'}, {type: 'y'}]}))
        .toEqual('f%5Btype%5D=x&f%5Btype%5D=y');
  });

  test('should flatten nested arrays into repeated parameters', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({x: [[1, 2], [3]]})).toEqual('x=1&x=2&x=3');
  });

  test('should serialize Dates as ISO 8601 strings', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    const date = new Date('2020-01-02T03:04:05.678Z');
    expect(paramsSerializer({d: date, nested: {when: date}}))
        .toEqual('d=2020-01-02T03%3A04%3A05.678Z' +
            '&nested%5Bwhen%5D=2020-01-02T03%3A04%3A05.678Z');
  });

  test('should ignore function values', () => {
    const paramsSerializer = axios.create.mock.calls[0][0].paramsSerializer;
    expect(paramsSerializer({fn: () => 1, ok: 'y'})).toEqual('ok=y');
  });

  test('should expose its base URL', () => {
    expect(httpClient.getBaseURL()).toEqual('/base/url');
  });

  describe('request()', () => {
    test('should perform request with the supplied http request builder', () => {
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request).toHaveBeenCalledTimes(1);
        expect(axiosMock.request).toHaveBeenCalledWith(requestBuilder.config);
      });
    });

    test('should add x-request-id header', () => {
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request.mock.calls[0][0].headers).toHaveProperty(X_REQUEST_ID_HEADER);
      });
    });

    test('should add a random UUID v4 as x-request-id header', () => {
      return httpClient.request(requestBuilder).then(() => {
        const requestId = axiosMock.request.mock.calls[0][0].headers[X_REQUEST_ID_HEADER];
        expect(requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      });
    });

    test('should add default read timeout to request configuration', () => {
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request.mock.calls[0][0].timeout).toEqual(1000);
      });
    });

    test('should add default write timeout to request configuration', () => {
      requestBuilder.setMethod('post');
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request.mock.calls[0][0].timeout).toEqual(2000);
      });
    });

    test('should not add default read timeout to request configuration if already provided', () => {
      requestBuilder.setTimeout(500);
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request.mock.calls[0][0].timeout).toEqual(500);
      });
    });

    test('should not add default write timeout to request configuration if already provided', () => {
      requestBuilder.setMethod('post');
      requestBuilder.setTimeout(500);
      return httpClient.request(requestBuilder).then(() => {
        expect(axiosMock.request.mock.calls[0][0].timeout).toEqual(500);
      });
    });
  });
});
