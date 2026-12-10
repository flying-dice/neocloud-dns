local http = require("neocloud:http")

local Request = {}
local headers = { ["cache-control"] = "no-store" }

function Request.failure(status, message)
    return http.response(status, { error = message }, headers)
end

function Request.json(status, payload)
    return http.response(status, payload, headers)
end

-- Browsers set Fetch Metadata independently of the script that sent the request.
function Request.accepts(req)
    local site = req:header("sec-fetch-site")
    if site and site ~= "" and site ~= "same-origin" and site ~= "none" then
        return false, Request.failure(403, "Open DNS on this node.")
    end
    if req.method == "POST" or req.method == "PUT" or req.method == "PATCH" then
        local media = (req:header("content-type") or ""):lower():match("^%s*([^;%s]+)")
        if media ~= "application/json" then
            return false, Request.failure(415, "Send a JSON object.")
        end
    end
    return true
end

function Request.body(req)
    if req:length() > 16384 then
        return nil, Request.failure(413, "The request is too large.")
    end
    local ok, payload = pcall(req.json, req)
    if not ok or type(payload) ~= "userdata" then
        return nil, Request.failure(400, "Use a JSON object.")
    end
    return payload
end

return Request
